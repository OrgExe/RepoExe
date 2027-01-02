import { readdirSync } from 'node:fs';
import { join, resolve } from 'node:path';

import { formatPacmanVersion, mapArchToPacman } from '../builders/pacman.ts';
import { normalizeArch } from '../core/dependencies.ts';
import { parseRecipe, resolveRecipeFile } from '../core/parser.ts';
import type { PackageRecipe } from '../core/types.ts';
import { compareDebianVersions, formatDebianVersion } from '../core/version.ts';

export const TARGET_ARCHES = ['aarch64', 'arm', 'x86_64', 'i686'] as const;
export const DEFAULT_COMPONENTS = ['main', 'gui'] as const;

export interface RepoDriftItem {
  name: string;
  arch: string;
  expectedVersion: string;
  publishedVersion: string | null;
  status: 'missing' | 'outdated';
}

/** Resolves the GitHub Releases APT base URL for an owner/repo slug. */
export function resolveAptBaseUrl(repository = process.env.GITHUB_REPOSITORY || ''): string {
  const override = process.env.REPOEXE_APT_URL?.trim();
  if (override) {
    return override.replace(/\/+$/, '');
  }
  const parts = repository.split('/').filter(Boolean);
  if (parts.length === 2) {
    const [owner, repo] = parts;
    return `https://github.com/${owner}/${repo}/releases/download`;
  }
  return 'https://github.com/OrgExe/RepoExe/releases/download';
}

/** Parses the `Components:` header from an APT `Release` file. */
export function parseReleaseComponents(releaseContent: string): string[] {
  for (const line of releaseContent.split(/\r?\n/)) {
    if (line.startsWith('Components:')) {
      return line.slice('Components:'.length).trim().split(/\s+/).filter(Boolean);
    }
  }
  return [];
}

/** Parses an APT `Packages` index into a map of package name to highest published version. */
export function parsePackagesIndex(content: string): Map<string, string> {
  const packages = new Map<string, string>();
  const stanzas = content.trim().split(/\r?\n\r?\n+/);
  for (const stanza of stanzas) {
    if (!stanza.trim()) {
      continue;
    }
    let pkgName = '';
    let pkgVersion = '';
    for (const line of stanza.split(/\r?\n/)) {
      if (line.startsWith('Package:')) {
        pkgName = line.slice('Package:'.length).trim();
      } else if (line.startsWith('Version:')) {
        pkgVersion = line.slice('Version:'.length).trim();
      }
    }
    if (!pkgName || !pkgVersion) {
      continue;
    }
    const existing = packages.get(pkgName);
    if (!existing || compareDebianVersions(pkgVersion, existing) > 0) {
      packages.set(pkgName, pkgVersion);
    }
  }
  return packages;
}

/** Resolves the concrete target architectures a recipe is expected to publish for. */
export function getExpectedArchitectures(
  recipe: Partial<Pick<PackageRecipe, 'arch' | 'arches'>>,
): string[] {
  const raw = recipe.arches?.length ? recipe.arches : recipe.arch ? [recipe.arch] : ['all'];
  const expanded = new Set<string>();
  for (const entry of raw) {
    const norm = normalizeArch(entry);
    if (norm === 'all') {
      for (const arch of TARGET_ARCHES) {
        expanded.add(arch);
      }
    } else if ((TARGET_ARCHES as readonly string[]).includes(norm)) {
      expanded.add(norm);
    }
  }
  if (expanded.size === 0) {
    return [...TARGET_ARCHES];
  }
  return [...expanded].sort();
}

/** Compares local recipes against live published APT package indexes per architecture. */
export function findRepoDrift(
  recipes: Array<
    Pick<PackageRecipe, 'name' | 'version'> &
      Partial<Pick<PackageRecipe, 'revision' | 'epoch' | 'arch' | 'arches'>>
  >,
  publishedByArch: Record<string, Map<string, string>>,
): RepoDriftItem[] {
  const drift: RepoDriftItem[] = [];
  for (const recipe of recipes) {
    const expectedVersion = formatDebianVersion(recipe);
    for (const arch of getExpectedArchitectures(recipe)) {
      const publishedVersion = publishedByArch[arch]?.get(recipe.name) ?? null;
      if (!publishedVersion) {
        drift.push({
          name: recipe.name,
          arch,
          expectedVersion,
          publishedVersion: null,
          status: 'missing',
        });
      } else if (compareDebianVersions(publishedVersion, expectedVersion) < 0) {
        drift.push({
          name: recipe.name,
          arch,
          expectedVersion,
          publishedVersion,
          status: 'outdated',
        });
      }
    }
  }
  return drift.sort((a, b) => a.name.localeCompare(b.name) || a.arch.localeCompare(b.arch));
}

/** Formats drift items as a grouped Markdown summary table for GitHub issues and logs. */
export function formatDriftMarkdown(drift: RepoDriftItem[], label = 'APT'): string {
  if (drift.length === 0) {
    return `All recipes are in sync with the live ${label} repository.`;
  }
  const byPackage = new Map<string, RepoDriftItem[]>();
  for (const item of drift) {
    const list = byPackage.get(item.name) ?? [];
    list.push(item);
    byPackage.set(item.name, list);
  }
  const lines = ['| Package | Expected Version | Published State |', '| :--- | :--- | :--- |'];
  for (const [pkgName, items] of byPackage) {
    const expected = items[0].expectedVersion;
    const states = items
      .map((i) =>
        i.publishedVersion ? `${i.arch}: \`${i.publishedVersion}\`` : `${i.arch}: _missing_`,
      )
      .join(', ');
    lines.push(`| \`${pkgName}\` | \`${expected}\` | ${states} |`);
  }
  return lines.join('\n');
}

/** Parses a Pacman ALPM `desc` file into package name, version, and architecture. */
export function parsePacmanDesc(
  content: string,
): { name: string; version: string; arch: string } | null {
  let section = '';
  let name = '';
  let version = '';
  let arch = '';
  for (const rawLine of content.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line) {
      section = '';
      continue;
    }
    if (line.startsWith('%') && line.endsWith('%')) {
      section = line;
      continue;
    }
    if (section === '%NAME%') {
      name = line;
    } else if (section === '%VERSION%') {
      version = line;
    } else if (section === '%ARCH%') {
      arch = line;
    }
  }
  if (!name || !version) {
    return null;
  }
  return { name, version, arch: arch || 'any' };
}

/**
 * Extracts `desc` entries from a gzip-compressed Pacman `.db` tar archive without requiring
 * external `bsdtar`/`tar` binaries.
 */
export function parsePacmanDbArchiveByArch(
  gzipBytes: Uint8Array<ArrayBuffer>,
  arches: readonly string[] = TARGET_ARCHES,
): Record<string, Map<string, string>> {
  const byArch: Record<string, Map<string, string>> = {};
  for (const arch of arches) {
    byArch[arch] = new Map<string, string>();
  }
  if (gzipBytes.length === 0) {
    return byArch;
  }
  const tar = Bun.gunzipSync(gzipBytes);
  const decoder = new TextDecoder();
  let offset = 0;

  while (offset + 512 <= tar.length) {
    const header = tar.subarray(offset, offset + 512);
    let allZero = true;
    for (let i = 0; i < 512; i++) {
      if (header[i] !== 0) {
        allZero = false;
        break;
      }
    }
    if (allZero) {
      break;
    }
    const nameEnd = header.indexOf(0, 0);
    const entryName = decoder.decode(
      header.subarray(0, nameEnd === -1 || nameEnd > 100 ? 100 : nameEnd),
    );
    const sizeStr = decoder.decode(header.subarray(124, 136)).replace(/\0.*$/, '').trim();
    const size = sizeStr ? Number.parseInt(sizeStr, 8) : 0;
    const dataStart = offset + 512;
    const dataEnd = dataStart + size;
    if (
      Number.isFinite(size) &&
      size >= 0 &&
      dataEnd <= tar.length &&
      entryName.endsWith('/desc')
    ) {
      const desc = parsePacmanDesc(decoder.decode(tar.subarray(dataStart, dataEnd)));
      if (desc) {
        const targetArches =
          desc.arch === 'any'
            ? arches
            : arches.filter(
                (a) =>
                  mapArchToPacman(a) === desc.arch || normalizeArch(a) === normalizeArch(desc.arch),
              );
        for (const arch of targetArches) {
          const targetMap = byArch[arch];
          const existing = targetMap.get(desc.name);
          if (!existing || compareDebianVersions(desc.version, existing) > 0) {
            targetMap.set(desc.name, desc.version);
          }
        }
      }
    }
    offset = dataStart + Math.ceil((Number.isFinite(size) && size > 0 ? size : 0) / 512) * 512;
  }
  return byArch;
}

/** Fetches live Pacman `.db` indexes per architecture (missing suite returns empty maps). */
export async function fetchLivePacmanPackagesByArch(
  baseUrl: string,
  components: readonly string[] = DEFAULT_COMPONENTS,
  arches: readonly string[] = TARGET_ARCHES,
): Promise<Record<string, Map<string, string>>> {
  const byArch: Record<string, Map<string, string>> = {};
  for (const arch of arches) {
    byArch[arch] = new Map<string, string>();
  }

  const tasks: Array<Promise<void>> = [];
  for (const component of components) {
    for (const arch of arches) {
      const pacArch = mapArchToPacman(arch);
      tasks.push(
        (async () => {
          const url = `${baseUrl}/pacman-${component}-${pacArch}/pacman-${component}.db`;
          const res = await fetch(url);
          if (res.status === 404) {
            return;
          }
          if (!res.ok) {
            throw new Error(`Failed to fetch Pacman DB ${url}: HTTP ${res.status}`);
          }
          const bytes = new Uint8Array(await res.arrayBuffer());
          const parsedByArch = parsePacmanDbArchiveByArch(bytes, [arch]);
          const targetMap = byArch[arch];
          for (const [pkg, ver] of parsedByArch[arch]) {
            const existing = targetMap.get(pkg);
            if (!existing || compareDebianVersions(ver, existing) > 0) {
              targetMap.set(pkg, ver);
            }
          }
        })(),
      );
    }
  }
  await Promise.all(tasks);
  return byArch;
}

/** Compares local recipes against live published Pacman `.db` indexes per architecture. */
export function findPacmanRepoDrift(
  recipes: Array<
    Pick<PackageRecipe, 'name' | 'version'> &
      Partial<Pick<PackageRecipe, 'revision' | 'epoch' | 'arch' | 'arches' | 'formats'>>
  >,
  publishedByArch: Record<string, Map<string, string>>,
): RepoDriftItem[] {
  const drift: RepoDriftItem[] = [];
  for (const recipe of recipes) {
    const fmts = recipe.formats || ['apt'];
    const emitsPacman = fmts.includes('pacman') || process.env.REPOEXE_EMIT_PACMAN !== '0';
    if (!emitsPacman) {
      continue;
    }
    const expectedVersion = formatPacmanVersion(recipe).fullVersion;
    for (const arch of getExpectedArchitectures(recipe)) {
      const publishedVersion = publishedByArch[arch]?.get(recipe.name) ?? null;
      if (!publishedVersion) {
        drift.push({
          name: recipe.name,
          arch,
          expectedVersion,
          publishedVersion: null,
          status: 'missing',
        });
      } else if (compareDebianVersions(publishedVersion, expectedVersion) < 0) {
        drift.push({
          name: recipe.name,
          arch,
          expectedVersion,
          publishedVersion,
          status: 'outdated',
        });
      }
    }
  }
  return drift.sort((a, b) => a.name.localeCompare(b.name) || a.arch.localeCompare(b.arch));
}

function formatCompactCell(items: RepoDriftItem[] | undefined, expectedArchCount?: number): string {
  if (!items || items.length === 0) {
    return '✅';
  }
  const expected = items[0].expectedVersion;
  const missing = items.filter((i) => i.status === 'missing').map((i) => i.arch);
  const outdated = items.filter((i) => i.status === 'outdated');
  const totalArches = expectedArchCount ?? TARGET_ARCHES.length;

  if (missing.length === totalArches && outdated.length === 0) {
    return `❌ \`${expected}\``;
  }

  const parts: string[] = [];
  if (missing.length > 0) {
    parts.push(`❌ ${missing.join(', ')}`);
  }
  if (outdated.length > 0) {
    const outSummary = outdated.map((i) => `${i.arch} \`${i.publishedVersion}\``).join(', ');
    parts.push(`⚠️ ${outSummary} → \`${expected}\``);
  }
  return parts.join(' · ');
}

export function formatCombinedDriftMarkdown(
  aptDrift: RepoDriftItem[],
  pacmanDrift: RepoDriftItem[],
  recipes?: Array<Pick<PackageRecipe, 'name'> & Partial<Pick<PackageRecipe, 'arch' | 'arches'>>>,
): string {
  if (aptDrift.length === 0 && pacmanDrift.length === 0) {
    return 'All recipes are in sync with the live APT and Pacman repositories.';
  }
  const expectedArchCountByPkg = new Map<string, number>();
  if (recipes) {
    for (const recipe of recipes) {
      expectedArchCountByPkg.set(recipe.name, getExpectedArchitectures(recipe).length);
    }
  }
  const aptByPkg = new Map<string, RepoDriftItem[]>();
  for (const item of aptDrift) {
    const list = aptByPkg.get(item.name) ?? [];
    list.push(item);
    aptByPkg.set(item.name, list);
  }
  const pacByPkg = new Map<string, RepoDriftItem[]>();
  for (const item of pacmanDrift) {
    const list = pacByPkg.get(item.name) ?? [];
    list.push(item);
    pacByPkg.set(item.name, list);
  }

  const allNames = Array.from(new Set([...aptByPkg.keys(), ...pacByPkg.keys()])).sort((a, b) =>
    a.localeCompare(b),
  );
  const summary = `**Summary:** APT: ${aptByPkg.size} · Pacman: ${pacByPkg.size} package(s) out of sync`;
  const lines = [
    summary,
    '',
    '| Package | APT | Pacman |',
    '| :--- | :--- | :--- |',
    ...allNames.map((name) => {
      const expectedCount = expectedArchCountByPkg.get(name);
      return `| \`${name}\` | ${formatCompactCell(aptByPkg.get(name), expectedCount)} | ${formatCompactCell(pacByPkg.get(name), expectedCount)} |`;
    }),
  ];
  return lines.join('\n');
}

export function loadAllRecipes(pkgRoot = resolve('pkg')): PackageRecipe[] {
  const recipes: PackageRecipe[] = [];
  for (const entry of readdirSync(pkgRoot, { withFileTypes: true })) {
    if (!entry.isDirectory()) {
      continue;
    }
    const recipePath = resolveRecipeFile(join(pkgRoot, entry.name));
    if (recipePath) {
      recipes.push(parseRecipe(recipePath));
    }
  }
  return recipes;
}

/** Parses a flat APT `Packages` index into per-architecture maps of package name to highest version. */
export function parsePackagesIndexByArch(
  content: string,
  arches: readonly string[] = TARGET_ARCHES,
): Record<string, Map<string, string>> {
  const byArch: Record<string, Map<string, string>> = {};
  for (const arch of arches) {
    byArch[arch] = new Map<string, string>();
  }
  const stanzas = content.trim().split(/\r?\n\r?\n+/);
  for (const stanza of stanzas) {
    if (!stanza.trim()) {
      continue;
    }
    let pkgName = '';
    let pkgVersion = '';
    let pkgArch = '';
    for (const line of stanza.split(/\r?\n/)) {
      if (line.startsWith('Package:')) {
        pkgName = line.slice('Package:'.length).trim();
      } else if (line.startsWith('Version:')) {
        pkgVersion = line.slice('Version:'.length).trim();
      } else if (line.startsWith('Architecture:')) {
        pkgArch = line.slice('Architecture:'.length).trim();
      }
    }
    if (!pkgName || !pkgVersion) {
      continue;
    }
    const normArch = pkgArch ? normalizeArch(pkgArch) : 'all';
    const targetArches = normArch === 'all' ? arches : byArch[normArch] ? [normArch] : [];
    for (const arch of targetArches) {
      const targetMap = byArch[arch];
      const existing = targetMap.get(pkgName);
      if (!existing || compareDebianVersions(pkgVersion, existing) > 0) {
        targetMap.set(pkgName, pkgVersion);
      }
    }
  }
  return byArch;
}

export async function fetchLivePackagesByArch(
  aptBaseUrl: string,
  components: readonly string[] = DEFAULT_COMPONENTS,
  arches: readonly string[] = TARGET_ARCHES,
): Promise<Record<string, Map<string, string>>> {
  const byArch: Record<string, Map<string, string>> = {};
  for (const arch of arches) {
    byArch[arch] = new Map<string, string>();
  }

  await Promise.all(
    components.map(async (component) => {
      const url = `${aptBaseUrl}/apt-${component}/Packages`;
      const res = await fetch(url);
      if (!res.ok) {
        throw new Error(`Failed to fetch APT index ${url}: HTTP ${res.status}`);
      }
      const text = await res.text();
      const parsedByArch = parsePackagesIndexByArch(text, arches);
      for (const arch of arches) {
        const targetMap = byArch[arch];
        for (const [pkg, ver] of parsedByArch[arch]) {
          const existing = targetMap.get(pkg);
          if (!existing || compareDebianVersions(ver, existing) > 0) {
            targetMap.set(pkg, ver);
          }
        }
      }
    }),
  );
  return byArch;
}

if (import.meta.main) {
  try {
    const args = process.argv.slice(2);
    const jsonFlag = args.includes('--json');
    const markdownFlag = args.includes('--markdown');
    const baseUrlIdx = args.indexOf('--base-url');
    const baseUrl =
      baseUrlIdx !== -1 && args[baseUrlIdx + 1]
        ? args[baseUrlIdx + 1].replace(/\/+$/, '')
        : resolveAptBaseUrl();

    const recipes = loadAllRecipes();
    const [publishedAptByArch, publishedPacmanByArch] = await Promise.all([
      fetchLivePackagesByArch(baseUrl),
      fetchLivePacmanPackagesByArch(baseUrl),
    ]);
    const drift = findRepoDrift(recipes, publishedAptByArch);
    const pacmanDrift = findPacmanRepoDrift(recipes, publishedPacmanByArch);
    const totalDrift = drift.length + pacmanDrift.length;

    if (jsonFlag) {
      console.log(
        JSON.stringify({ baseUrl, totalRecipes: recipes.length, drift, pacmanDrift }, null, 2),
      );
    } else if (markdownFlag) {
      console.log(formatCombinedDriftMarkdown(drift, pacmanDrift, recipes));
    } else if (totalDrift === 0) {
      console.log(`✓ All ${recipes.length} recipes are synced with APT and Pacman at ${baseUrl}`);
    } else {
      console.error(
        `✗ Found ${totalDrift} out-of-sync package entries (APT: ${drift.length}, Pacman: ${pacmanDrift.length}) against ${baseUrl}:`,
      );
      console.error(formatCombinedDriftMarkdown(drift, pacmanDrift, recipes));
    }

    process.exit(totalDrift > 0 ? 1 : 0);
  } catch (err) {
    console.error(
      `Error checking repository sync: ${err instanceof Error ? err.message : String(err)}`,
    );
    process.exit(2);
  }
}
