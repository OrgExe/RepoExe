import { execFileSync } from 'node:child_process';
import {
  existsSync,
  lstatSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { join, relative, resolve } from 'node:path';

import {
  type DependencyClause,
  filterDepsForArch,
  parseDependencyList,
  type VersionOperator,
} from '../core/dependencies.ts';
import type { PackageRecipe } from '../core/types.ts';
import { getPackageSourceDateEpoch } from './debian.ts';

/** Maps RepoExe canonical architectures to Termux Pacman architecture names. */
export const PACMAN_ARCH_MAP: Record<string, string> = {
  all: 'any',
  any: 'any',
  aarch64: 'aarch64',
  arm64: 'aarch64',
  arm: 'armv7h',
  armv7l: 'armv7h',
  armv7h: 'armv7h',
  armhf: 'armv7h',
  x86_64: 'x86_64',
  amd64: 'x86_64',
  i686: 'i686',
  i386: 'i686',
  x86: 'i686',
};

const EXCLUDED_ROOT_ENTRIES = new Set([
  'DEBIAN',
  'recipe.ts',
  'pkg.yml',
  '__init__.py',
  '.PKGINFO',
  '.MTREE',
  '.INSTALL',
  '.BUILDINFO',
]);

export function mapArchToPacman(arch: string): string {
  const key = arch.trim().toLowerCase();
  return PACMAN_ARCH_MAP[key] || arch;
}

/**
 * Normalizes a recipe version into Pacman's `[epoch:]pkgver-pkgrel` format.
 *
 * - Replaces `-` in upstream `pkgver` with `.` (Pacman reserves `-` for `pkgver-pkgrel`).
 * - Strips `~` pre-release markers (`~rc1` -> `rc1`).
 * - Uses strictly increasing `pkgrel = Math.max(0, Math.floor(revision)) + 1` (0 -> 1, 1 -> 2, ...).
 */
export function formatPacmanVersion(recipe: {
  version: string;
  revision?: number;
  epoch?: number;
}): { epoch: number; pkgver: string; pkgrel: number; fullVersion: string } {
  const epoch = recipe.epoch && recipe.epoch > 0 ? Math.floor(recipe.epoch) : 0;
  const rawRev = recipe.revision ?? 0;
  const pkgrel = Math.max(0, Math.floor(rawRev)) + 1;

  const pkgver = recipe.version
    .trim()
    .replace(/~([a-zA-Z0-9])/g, '$1')
    .replace(/~/g, '')
    .replace(/-/g, '.')
    .replace(/[^a-zA-Z0-9._+]/g, '_');

  const fullVersion = epoch > 0 ? `${epoch}:${pkgver}-${pkgrel}` : `${pkgver}-${pkgrel}`;
  return { epoch, pkgver, pkgrel, fullVersion };
}

/**
 * Parses a Debian-style version constraint string (`[epoch:]upstream[-revision]`) into its
 * components and formats it using the same rules as `formatPacmanVersion`.
 */
export function formatPacmanDependencyVersion(rawVersion: string): string {
  let rest = rawVersion.trim();
  let epoch = 0;
  const epochMatch = rest.match(/^(\d+):(.*)$/);
  if (epochMatch) {
    epoch = parseInt(epochMatch[1] || '0', 10);
    rest = epochMatch[2] || '';
  }

  let hasRevision = false;
  let revision = 0;
  const lastDash = rest.lastIndexOf('-');
  if (lastDash !== -1) {
    const revPart = rest.slice(lastDash + 1);
    if (/^\d+$/.test(revPart)) {
      hasRevision = true;
      revision = parseInt(revPart, 10);
      rest = rest.slice(0, lastDash);
    }
  }

  const formatted = formatPacmanVersion({ version: rest, epoch, revision });
  if (hasRevision) {
    return formatted.fullVersion;
  }
  return epoch > 0 ? `${epoch}:${formatted.pkgver}` : formatted.pkgver;
}

export function formatPacmanDescription(description?: string): string {
  if (!description) {
    return '';
  }
  const firstLine = description.split('\n')[0] || '';
  return firstLine.replace(/\s+/g, ' ').trim();
}

function mapVersionOperator(op: VersionOperator): string {
  switch (op) {
    case '<<':
      return '<';
    case '>>':
      return '>';
    case '<=':
    case '>=':
    case '=':
      return op;
    default:
      return '';
  }
}

/**
 * Converts parsed Debian-style dependency clauses into Pacman `depend` strings. For OR alternatives
 * (`a | b`), Pacman uses the primary (first) package.
 */
export function formatPacmanDependencies(clauses: DependencyClause[]): string[] {
  const out: string[] = [];
  for (const clause of clauses) {
    const primary = clause[0];
    if (!primary?.name) {
      continue;
    }
    if (
      primary.versionConstraint &&
      primary.versionConstraint.operator &&
      primary.versionConstraint.version
    ) {
      const op = mapVersionOperator(primary.versionConstraint.operator);
      const normVer = formatPacmanDependencyVersion(primary.versionConstraint.version);
      out.push(`${primary.name}${op}${normVer}`);
    } else {
      out.push(primary.name);
    }
  }
  return out;
}

function resolveArchDeps(raw: string[] | string | undefined, targetArch: string): string[] {
  if (!raw) {
    return [];
  }
  const clauses = parseDependencyList(raw);
  const filtered = filterDepsForArch(clauses, targetArch);
  return formatPacmanDependencies(filtered);
}

/** Recursively computes total apparent size (in bytes) of staged files, excluding package metadata. */
export function getDirectorySizeBytes(dir: string): number {
  let total = 0;
  if (!existsSync(dir)) {
    return 0;
  }

  const walk = (current: string, isRoot: boolean): void => {
    for (const entry of readdirSync(current)) {
      if (isRoot && EXCLUDED_ROOT_ENTRIES.has(entry)) {
        continue;
      }
      const fullPath = join(current, entry);
      const stat = lstatSync(fullPath);
      if (stat.isDirectory()) {
        walk(fullPath, false);
      } else if (stat.isFile() || stat.isSymbolicLink()) {
        total += stat.size;
      }
    }
  };

  walk(dir, true);
  return total;
}

export interface PacmanBuildOptions {
  targetArch: string;
  installedSizeBytes?: number;
  buildDate?: number;
  packager?: string;
}

/** Generates `.PKGINFO` content for a RepoExe recipe. */
export function generatePkgInfo(recipe: PackageRecipe, options: PacmanBuildOptions): string {
  const { fullVersion } = formatPacmanVersion(recipe);
  const arch = mapArchToPacman(options.targetArch);
  const pkgdesc = formatPacmanDescription(recipe.description) || `${recipe.name} package`;
  const buildDate = options.buildDate ?? getPackageSourceDateEpoch(join('pkg', recipe.name));
  const packager = options.packager || recipe.maintainer || 'RepoExe <repoexe@orgexe.github.io>';
  const size = options.installedSizeBytes ?? 0;

  const lines: string[] = [
    `# Generated by RepoExe Pacman builder`,
    `pkgname = ${recipe.name}`,
    `pkgver = ${fullVersion}`,
    `pkgdesc = ${pkgdesc}`,
    `url = ${recipe.homepage || 'https://github.com/OrgExe/RepoExe'}`,
    `builddate = ${buildDate}`,
    `packager = ${packager}`,
    `size = ${size}`,
    `arch = ${arch}`,
  ];

  if (recipe.license) {
    lines.push(`license = ${recipe.license}`);
  }

  for (const dep of resolveArchDeps(recipe.deps, options.targetArch)) {
    lines.push(`depend = ${dep}`);
  }

  for (const opt of [
    ...resolveArchDeps(recipe.recommends, options.targetArch),
    ...resolveArchDeps(recipe.suggests, options.targetArch),
  ]) {
    lines.push(`optdepend = ${opt}`);
  }

  for (const conflict of resolveArchDeps(recipe.conflicts, options.targetArch)) {
    lines.push(`conflict = ${conflict}`);
  }

  for (const provides of resolveArchDeps(recipe.provides, options.targetArch)) {
    lines.push(`provides = ${provides}`);
  }

  for (const replaces of resolveArchDeps(recipe.replaces, options.targetArch)) {
    lines.push(`replaces = ${replaces}`);
  }

  return `${lines.join('\n')}\n`;
}

function buildMaintainerRunner(scriptBody: string, tag: string, argsExpr: string): string {
  const trimmed = scriptBody.trim();
  const normalized = trimmed.startsWith('#!') ? trimmed : `#!/bin/sh\n${trimmed}`;
  const delimiter = `__REPOEXE_${tag}_SCRIPT_EOF__`;
  const lines = [
    `  _tmp_script="$(mktemp "\${TMPDIR:-/data/data/com.termux/files/usr/tmp}/repoexe-${tag}.XXXXXX")"`,
    `  trap 'rm -f "$_tmp_script"' EXIT INT TERM`,
    `  cat << '${delimiter}' > "$_tmp_script"`,
    normalized,
    delimiter,
    `  chmod 700 "$_tmp_script"`,
    `  "$_tmp_script" ${argsExpr}`,
    `  _rc=$?`,
    `  rm -f "$_tmp_script"`,
    `  trap - EXIT INT TERM`,
    `  return $_rc`,
  ];
  return lines.join('\n');
}

/**
 * Generates a Pacman `.INSTALL` script from recipe maintainer scripts (`preinst`, `postinst`,
 * `prerm`, `postrm`). Each hook writes the script body to a temporary file so its declared `#!`
 * interpreter runs in a separate process, and translates Pacman lifecycle arguments into dpkg
 * action arguments. Returns `null` when no supported scripts are present.
 */
export function generatePacmanInstallScript(
  maintainerScripts?: Record<string, string>,
): string | null {
  if (!maintainerScripts) {
    return null;
  }

  const blocks: string[] = [];
  if (maintainerScripts.preinst) {
    blocks.push(
      `pre_install() {\n${buildMaintainerRunner(maintainerScripts.preinst, 'PREINST', 'install')}\n}`,
    );
    blocks.push(
      `pre_upgrade() {\n${buildMaintainerRunner(maintainerScripts.preinst, 'PREINST_UP', 'upgrade "$2"')}\n}`,
    );
  }
  if (maintainerScripts.postinst) {
    blocks.push(
      `post_install() {\n${buildMaintainerRunner(maintainerScripts.postinst, 'POSTINST', 'configure')}\n}`,
    );
    blocks.push(
      `post_upgrade() {\n${buildMaintainerRunner(maintainerScripts.postinst, 'POSTINST_UP', 'configure "$2"')}\n}`,
    );
  }
  if (maintainerScripts.prerm) {
    blocks.push(
      `pre_remove() {\n${buildMaintainerRunner(maintainerScripts.prerm, 'PRERM', 'remove')}\n}`,
    );
  }
  if (maintainerScripts.postrm) {
    blocks.push(
      `post_remove() {\n${buildMaintainerRunner(maintainerScripts.postrm, 'POSTRM', 'remove')}\n}`,
    );
  }

  if (blocks.length === 0) {
    return null;
  }
  return `${blocks.join('\n\n')}\n`;
}

function listPayloadEntries(stageDir: string): string[] {
  const entries: string[] = [];
  for (const name of readdirSync(stageDir).sort()) {
    if (EXCLUDED_ROOT_ENTRIES.has(name)) {
      continue;
    }
    entries.push(name);
  }
  return entries;
}

export function getPacmanFilename(recipe: PackageRecipe, targetArch: string): string {
  const { fullVersion } = formatPacmanVersion(recipe);
  const arch = mapArchToPacman(targetArch);
  return `${recipe.name}-${fullVersion}-${arch}.pkg.tar.zst`;
}

/**
 * Builds a `.pkg.tar.zst` Pacman package from an already-staged `DESTDIR`. Requires `bsdtar`
 * (libarchive-tools) and `gzip` in `PATH`.
 */
export function buildPacmanPackage(
  recipe: PackageRecipe,
  stageDir: string,
  outDir: string,
  targetArch: string,
  options?: { buildDate?: number; packager?: string },
): string {
  const absStageDir = resolve(stageDir);
  if (!existsSync(absStageDir)) {
    throw new Error(`Staging directory not found: ${stageDir}`);
  }

  mkdirSync(outDir, { recursive: true });
  const filename = getPacmanFilename(recipe, targetArch);
  const outPath = resolve(outDir, filename);
  const installedSizeBytes = getDirectorySizeBytes(absStageDir);

  const metaDir = mkdtempSync(join(tmpdir(), 'repoexe-pacman-meta-'));
  try {
    const pkgInfo = generatePkgInfo(recipe, {
      targetArch,
      installedSizeBytes,
      buildDate: options?.buildDate,
      packager: options?.packager,
    });
    writeFileSync(join(metaDir, '.PKGINFO'), pkgInfo, 'utf8');

    const metaEntries = ['.PKGINFO'];
    const installScript = generatePacmanInstallScript(recipe.maintainer_scripts);
    if (installScript) {
      writeFileSync(join(metaDir, '.INSTALL'), installScript, 'utf8');
      metaEntries.push('.INSTALL');
    }

    const payloadEntries = listPayloadEntries(absStageDir);
    const tarArgs: string[] = ['-C', metaDir, ...metaEntries];
    if (payloadEntries.length > 0) {
      tarArgs.push('-C', absStageDir, ...payloadEntries);
    }

    // Generate deterministic gzip-compressed .MTREE describing metadata + payload.
    const mtreeRaw = execFileSync(
      'bsdtar',
      [
        '--format=mtree',
        '--options=!all,use-set,type,uid,gid,mode,time,size,md5,sha256,link',
        '-cf',
        '-',
        ...tarArgs,
      ],
      { maxBuffer: 64 * 1024 * 1024 },
    );
    const mtreeGz = execFileSync('gzip', ['-c', '-n'], {
      input: mtreeRaw,
      maxBuffer: 64 * 1024 * 1024,
    });
    writeFileSync(join(metaDir, '.MTREE'), mtreeGz);

    const finalEntries = ['.PKGINFO', '.MTREE', ...(installScript ? ['.INSTALL'] : [])];
    const finalArgs: string[] = ['--zstd', '-cf', outPath, '-C', metaDir, ...finalEntries];
    if (payloadEntries.length > 0) {
      finalArgs.push('-C', absStageDir, ...payloadEntries);
    }

    execFileSync('bsdtar', finalArgs);
    return relative(process.cwd(), outPath) || outPath;
  } finally {
    rmSync(metaDir, { recursive: true, force: true });
  }
}
