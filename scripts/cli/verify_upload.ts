import { spawnSync } from 'node:child_process';
import { existsSync, mkdtempSync, readdirSync, readFileSync, rmSync, statSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { basename, join, relative, resolve } from 'node:path';

import {
  extractDebianField,
  parseAptPackagesIndex,
  type PrecomputedAptEntry,
} from '../builders/debian.ts';
import { normalizeArch, parseSingleToken, type VersionOperator } from '../core/dependencies.ts';
import { parseRecipe, resolveRecipeFile } from '../core/parser.ts';
import { getSubpackageNames } from '../core/subpkg.ts';
import {
  compareDebianVersions,
  formatDebianFilenameVersion,
  formatDebianVersion,
  satisfiesVersionConstraint,
} from '../core/version.ts';
import { type DebFileIndex, FILE_INDEX_ASSET_NAME } from './index_gen.ts';

const APT_SUITES = ['apt-main', 'apt-gui'] as const;
const ARCHIVE_LIST_MAX_BUFFER = 64 * 1024 * 1024;
const FORBIDDEN_ROOT_METADATA = new Set(['recipe.ts', 'pkg.yml', '__init__.py']);
const ARCH_QUALIFIED_CHECK_FIELDS = [
  'Depends',
  'Pre-Depends',
  'Recommends',
  'Suggests',
  'Conflicts',
  'Replaces',
  'Breaks',
  'Provides',
] as const;

export interface ParsedRelation {
  name: string;
  operator?: VersionOperator;
  version?: string;
}

export interface DebRelations {
  pkg: string;
  version: string;
  arch: string;
  conflicts: ParsedRelation[];
  replaces: ParsedRelation[];
  breaks: ParsedRelation[];
}

export interface LocalDebRecord {
  path: string;
  filename: string;
  control: string;
  rel: DebRelations;
  paths: string[];
  archGroup: string;
}

export interface PublishedPackageMeta {
  pkg: string;
  version: string;
  arch: string;
  filename: string;
  suite: string;
  rel: DebRelations;
}

export interface PublishedState {
  packages: PublishedPackageMeta[];
  fileIndex: DebFileIndex;
}

export interface RecipeVersionTarget {
  parentPkg: string;
  pkg: string;
  version: string;
  revision: number;
  epoch: number;
  debVersion: string;
  filenameVersion: string;
}

export function parseRelationField(raw: string | undefined): ParsedRelation[] {
  if (!raw || !raw.trim()) {
    return [];
  }
  const results: ParsedRelation[] = [];
  for (const part of raw.split(',')) {
    const trimmed = part.trim();
    if (!trimmed) {
      continue;
    }
    const token = parseSingleToken(trimmed);
    const name = token.name.split(':')[0]?.trim() || '';
    if (!name) {
      continue;
    }
    const entry: ParsedRelation = { name };
    if (token.versionConstraint?.operator && token.versionConstraint?.version) {
      entry.operator = token.versionConstraint.operator;
      entry.version = token.versionConstraint.version;
    }
    results.push(entry);
  }
  return results;
}

export function parseControlRelations(
  control: string,
  fallbackPkg: string = '',
  fallbackVer: string = '',
  fallbackArch: string = '',
): DebRelations {
  const pkg = extractDebianField(control, 'Package') || fallbackPkg;
  const version = extractDebianField(control, 'Version') || fallbackVer;
  const rawArch = extractDebianField(control, 'Architecture') || fallbackArch;
  const arch = rawArch === 'all' ? 'all' : normalizeArch(rawArch);
  return {
    pkg,
    version,
    arch,
    conflicts: parseRelationField(extractDebianField(control, 'Conflicts')),
    replaces: parseRelationField(extractDebianField(control, 'Replaces')),
    breaks: parseRelationField(extractDebianField(control, 'Breaks')),
  };
}

export function doesRelationListMatch(
  relations: ParsedRelation[],
  target: Pick<DebRelations, 'pkg' | 'version'>,
): boolean {
  for (const rel of relations) {
    if (rel.name !== target.pkg) {
      continue;
    }
    if (!rel.operator || !rel.version) {
      return true;
    }
    if (
      satisfiesVersionConstraint(target.version, {
        operator: rel.operator,
        version: rel.version,
      })
    ) {
      return true;
    }
  }
  return false;
}

export function relationsAllowOverlap(a: DebRelations, b: DebRelations): boolean {
  return (
    doesRelationListMatch(a.conflicts, b) ||
    doesRelationListMatch(b.conflicts, a) ||
    doesRelationListMatch(a.replaces, b) ||
    doesRelationListMatch(b.replaces, a) ||
    doesRelationListMatch(a.breaks, b) ||
    doesRelationListMatch(b.breaks, a)
  );
}

export function archesOverlap(a: string, b: string): boolean {
  const na = a === 'all' ? 'all' : normalizeArch(a);
  const nb = b === 'all' ? 'all' : normalizeArch(b);
  return na === 'all' || nb === 'all' || na === nb;
}

export function extractFilenameDebVersion(filename: string): string {
  const match = filename.match(/^[^_]+_(.+)_[^_]+\.deb$/);
  return match?.[1] || '';
}

export function formatExpectedDebFilename(
  rel: Pick<DebRelations, 'pkg' | 'version' | 'arch'>,
): string {
  const filenameVer = rel.version.replace(':', '_');
  return `${rel.pkg}_${filenameVer}_${rel.arch}.deb`;
}

export function collectChangedRecipeTargets(
  repoRoot: string,
  baseSha: string,
  headSha: string,
): RecipeVersionTarget[] {
  const diffRes = spawnSync(
    'git',
    ['diff', '--name-only', `${baseSha}...${headSha}`, '--', 'pkg/'],
    { cwd: repoRoot, encoding: 'utf-8' },
  );
  if (diffRes.status !== 0) {
    throw new Error(
      `Failed to diff changed packages between ${baseSha} and ${headSha}: ${diffRes.stderr?.trim() || diffRes.status}`,
    );
  }
  const pkgDirs = new Set<string>();
  for (const line of (diffRes.stdout || '').split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed) {
      continue;
    }
    const parts = trimmed.split('/');
    if (parts.length >= 2 && parts[0] === 'pkg' && parts[1]) {
      pkgDirs.add(parts[1]);
    }
  }

  const targets: RecipeVersionTarget[] = [];
  for (const dirName of Array.from(pkgDirs).sort()) {
    const recipePath = resolveRecipeFile(join(repoRoot, 'pkg', dirName));
    if (!recipePath) {
      continue;
    }
    const recipe = parseRecipe(recipePath);
    const parentPkg = recipe.name || dirName;
    const debVersion = formatDebianVersion(recipe);
    const filenameVersion = formatDebianFilenameVersion(recipe);
    const revision = recipe.revision ?? 0;
    const epoch = recipe.epoch ?? 0;
    const pkgNames = [parentPkg, ...getSubpackageNames(recipe)];
    const seen = new Set<string>();
    for (const pkg of pkgNames) {
      if (!pkg || seen.has(pkg)) {
        continue;
      }
      seen.add(pkg);
      targets.push({
        parentPkg,
        pkg,
        version: recipe.version,
        revision,
        epoch,
        debVersion,
        filenameVersion,
      });
    }
  }
  return targets;
}

export function checkPreflightTargets(
  targets: RecipeVersionTarget[],
  published: PublishedState,
  releaseAssetFallback?: (parentPkg: string) => string[] | null,
): string[] {
  const errors: string[] = [];
  const publishedByPkg = new Map<string, PublishedPackageMeta[]>();
  for (const entry of published.packages) {
    let list = publishedByPkg.get(entry.pkg);
    if (!list) {
      list = [];
      publishedByPkg.set(entry.pkg, list);
    }
    list.push(entry);
  }

  const fallbackCache = new Map<string, string[] | null>();
  for (const target of targets) {
    const existing = publishedByPkg.get(target.pkg) || [];
    const filenamePrefix = `${target.pkg}_${target.filenameVersion}_`;

    for (const pub of existing) {
      if (pub.filename.startsWith(filenamePrefix)) {
        errors.push(
          `Package '${target.pkg}' version '${target.debVersion}' (${pub.suite}/${pub.arch}) already exists as '${pub.filename}'. Bump version or revision, or add %ci:skip-upload-test on its own line in the commit description.`,
        );
      } else if (compareDebianVersions(target.debVersion, pub.version) < 0) {
        errors.push(
          `Package '${target.pkg}' version '${target.debVersion}' is older than published '${pub.version}' (${pub.suite}/${pub.arch}). Bump version or epoch.`,
        );
      }
    }

    if (releaseAssetFallback) {
      let assets = fallbackCache.get(target.parentPkg);
      if (assets === undefined) {
        assets = releaseAssetFallback(target.parentPkg);
        fallbackCache.set(target.parentPkg, assets);
      }
      if (assets) {
        for (const assetName of assets) {
          if (assetName.startsWith(filenamePrefix)) {
            const msg = `Package '${target.pkg}' version '${target.debVersion}' already exists in release '${target.parentPkg}' (${assetName}). Bump version or revision, or add %ci:skip-upload-test on its own line in the commit description.`;
            if (!errors.some((e) => e.includes(assetName))) {
              errors.push(msg);
            }
          }
        }
      }
    }
  }

  return errors;
}

export function validateLocalDebControlAndPaths(deb: LocalDebRecord): string[] {
  const errors: string[] = [];
  const { pkg, version, arch } = deb.rel;

  if (!pkg) {
    errors.push(`${deb.filename}: missing required DEBIAN/control field 'Package'.`);
  }
  if (!version) {
    errors.push(`${deb.filename}: missing required DEBIAN/control field 'Version'.`);
  }
  if (!arch) {
    errors.push(`${deb.filename}: missing required DEBIAN/control field 'Architecture'.`);
  }

  if (pkg && version && arch) {
    const expected = formatExpectedDebFilename(deb.rel);
    if (deb.filename !== expected) {
      errors.push(
        `${deb.filename}: filename does not match DEBIAN/control metadata (expected '${expected}').`,
      );
    }
  }

  for (const field of ARCH_QUALIFIED_CHECK_FIELDS) {
    const val = extractDebianField(deb.control, field);
    if (val && /\[[^\]]+\]/.test(val)) {
      errors.push(
        `${deb.filename}: DEBIAN/control field '${field}' contains forbidden architecture qualifier: ${val}`,
      );
    }
  }

  for (const p of deb.paths) {
    const normalized = p.replace(/^\.\//, '');
    if (FORBIDDEN_ROOT_METADATA.has(normalized)) {
      errors.push(
        `${deb.filename}: forbidden source metadata file '${normalized}' found at archive root.`,
      );
    }
  }

  return errors;
}

export function checkLocalFileConflicts(localDebs: LocalDebRecord[]): string[] {
  const errors: string[] = [];
  const fileMapByArch = new Map<string, Map<string, LocalDebRecord>>();

  for (const deb of localDebs) {
    const targetArches =
      deb.rel.arch === 'all' ? ['aarch64', 'arm', 'x86_64', 'i686'] : [deb.rel.arch];
    for (const arch of targetArches) {
      let archMap = fileMapByArch.get(arch);
      if (!archMap) {
        archMap = new Map<string, LocalDebRecord>();
        fileMapByArch.set(arch, archMap);
      }
      for (const p of deb.paths) {
        const existing = archMap.get(p);
        if (existing && existing.rel.pkg !== deb.rel.pkg) {
          if (!relationsAllowOverlap(deb.rel, existing.rel)) {
            errors.push(
              `[${arch}] Local conflict: '${deb.rel.pkg}' (${deb.filename}) and '${existing.rel.pkg}' (${existing.filename}) both ship '${p}' without Conflicts/Replaces/Breaks.`,
            );
          }
        } else {
          archMap.set(p, deb);
        }
      }
    }
  }

  return Array.from(new Set(errors));
}

export function checkPublishedCollisionsAndVersions(
  localDebs: LocalDebRecord[],
  published: PublishedState,
): string[] {
  const errors: string[] = [];
  const publishedByPkg = new Map<string, PublishedPackageMeta[]>();
  const publishedByFilename = new Map<string, PublishedPackageMeta>();

  for (const pub of published.packages) {
    publishedByFilename.set(pub.filename, pub);
    let list = publishedByPkg.get(pub.pkg);
    if (!list) {
      list = [];
      publishedByPkg.set(pub.pkg, list);
    }
    list.push(pub);
  }

  for (const deb of localDebs) {
    const existingExact = publishedByFilename.get(deb.filename);
    if (existingExact) {
      errors.push(
        `'${deb.filename}' (${existingExact.suite}/${existingExact.arch}) already exists in published repository (missed bump/revbump).`,
      );
    }

    const existingVersions = publishedByPkg.get(deb.rel.pkg) || [];
    for (const pub of existingVersions) {
      if (!archesOverlap(deb.rel.arch, pub.arch)) {
        continue;
      }
      if (compareDebianVersions(deb.rel.version, pub.version) < 0) {
        errors.push(
          `'${deb.rel.pkg}' ${deb.rel.version} (${deb.rel.arch}) is older than published ${pub.version} (${pub.suite}/${pub.arch}).`,
        );
      }
    }
  }

  // Build path index from published file-index.json.gz for fast lookup
  const pubFilesByArch = new Map<string, Map<string, PublishedPackageMeta[]>>();
  for (const pub of published.packages) {
    const idxEntry = published.fileIndex[pub.filename];
    if (!idxEntry) {
      continue;
    }
    const targetArches = pub.arch === 'all' ? ['aarch64', 'arm', 'x86_64', 'i686'] : [pub.arch];
    for (const arch of targetArches) {
      let archMap = pubFilesByArch.get(arch);
      if (!archMap) {
        archMap = new Map<string, PublishedPackageMeta[]>();
        pubFilesByArch.set(arch, archMap);
      }
      for (const p of idxEntry.paths) {
        let owners = archMap.get(p);
        if (!owners) {
          owners = [];
          archMap.set(p, owners);
        }
        owners.push(pub);
      }
    }
  }

  for (const deb of localDebs) {
    const targetArches =
      deb.rel.arch === 'all' ? ['aarch64', 'arm', 'x86_64', 'i686'] : [deb.rel.arch];
    for (const arch of targetArches) {
      const archMap = pubFilesByArch.get(arch);
      if (!archMap) {
        continue;
      }
      for (const p of deb.paths) {
        const owners = archMap.get(p);
        if (!owners) {
          continue;
        }
        for (const pub of owners) {
          if (pub.pkg === deb.rel.pkg) {
            continue;
          }
          if (!relationsAllowOverlap(deb.rel, pub.rel)) {
            errors.push(
              `[${arch}] Published conflict: '${deb.rel.pkg}' (${deb.filename}) and '${pub.pkg}' (${pub.filename}, ${pub.suite}) both ship '${p}' without Conflicts/Replaces/Breaks.`,
            );
          }
        }
      }
    }
  }

  return Array.from(new Set(errors));
}

export function fingerprintDeb(debPath: string): string {
  const workDir = mkdtempSync(join(process.env.TMPDIR || tmpdir(), 'repoexe-deb-fp-'));
  try {
    const dataDir = join(workDir, 'data');
    const ctrlDir = join(workDir, 'control');
    const extractData = spawnSync('dpkg-deb', ['-x', debPath, dataDir], { encoding: 'utf-8' });
    if (extractData.status !== 0) {
      throw new Error(`dpkg-deb -x failed for ${debPath}: ${extractData.stderr?.trim()}`);
    }
    const extractCtrl = spawnSync('dpkg-deb', ['-e', debPath, ctrlDir], { encoding: 'utf-8' });
    if (extractCtrl.status !== 0) {
      throw new Error(`dpkg-deb -e failed for ${debPath}: ${extractCtrl.stderr?.trim()}`);
    }

    const listRes = spawnSync(
      'sh',
      [
        '-c',
        'dpkg-deb --fsys-tarfile "$1" | tar -tv --numeric-owner | awk \'{ $4 = ""; $5 = ""; print }\' | LC_ALL=C sort',
        '--',
        debPath,
      ],
      { encoding: 'utf-8', maxBuffer: ARCHIVE_LIST_MAX_BUFFER },
    );
    if (listRes.status !== 0) {
      throw new Error(
        `tar listing failed for ${debPath}: ${listRes.stderr?.trim() || listRes.error?.message || `exit ${listRes.status}`}`,
      );
    }

    const hashTree = (rootDir: string): string[] => {
      const lines: string[] = [];
      const walk = (dir: string): void => {
        if (!existsSync(dir)) {
          return;
        }
        const entries = readdirSync(dir, { withFileTypes: true }).sort((a, b) =>
          a.name.localeCompare(b.name),
        );
        for (const entry of entries) {
          const full = join(dir, entry.name);
          if (entry.isDirectory()) {
            walk(full);
          } else if (entry.isFile()) {
            const relPath = relative(rootDir, full);
            const hash = new Bun.CryptoHasher('sha256').update(readFileSync(full)).digest('hex');
            lines.push(`${hash}  ${relPath}`);
          }
        }
      };
      walk(rootDir);
      return lines.sort();
    };

    return [
      '## data',
      (listRes.stdout || '').trimEnd(),
      ...hashTree(dataDir),
      '## control',
      ...hashTree(ctrlDir),
    ].join('\n');
  } finally {
    rmSync(workDir, { recursive: true, force: true });
  }
}

export function checkPlatformIndependentConsistency(
  localDebs: LocalDebRecord[],
  fingerprintFn: (debPath: string) => string = fingerprintDeb,
): string[] {
  const errors: string[] = [];
  const byFilename = new Map<string, LocalDebRecord[]>();

  for (const deb of localDebs) {
    if (!deb.filename.endsWith('_all.deb')) {
      continue;
    }
    let group = byFilename.get(deb.filename);
    if (!group) {
      group = [];
      byFilename.set(deb.filename, group);
    }
    group.push(deb);
  }

  for (const [filename, copies] of byFilename.entries()) {
    if (copies.length < 2) {
      continue;
    }
    const first = copies[0]!;
    const firstFp = fingerprintFn(first.path);
    for (let i = 1; i < copies.length; i++) {
      const other = copies[i]!;
      const otherFp = fingerprintFn(other.path);
      if (firstFp !== otherFp) {
        errors.push(
          `Platform-independent package '${filename}' differs between '${first.archGroup}' and '${other.archGroup}'.`,
        );
      }
    }
  }

  return errors;
}

function extractDebPathsFromArchive(debPath: string): string[] {
  const listRes = spawnSync('dpkg-deb', ['-c', debPath], {
    encoding: 'utf-8',
    maxBuffer: ARCHIVE_LIST_MAX_BUFFER,
  });
  if (listRes.status !== 0) {
    throw new Error(
      `dpkg-deb -c failed for ${debPath}: ${listRes.stderr?.trim() || listRes.error?.message || `exit ${listRes.status}`}`,
    );
  }
  const paths: string[] = [];
  for (const line of (listRes.stdout || '').split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('d')) {
      continue;
    }
    const match = trimmed.match(/^\S+\s+\S+\s+\d+\s+\d{4}-\d{2}-\d{2}\s+\d{2}:\d{2}\s+(.+)$/);
    if (!match?.[1]) {
      continue;
    }
    let p = match[1];
    const arrowIdx = p.indexOf(' -> ');
    if (arrowIdx !== -1) {
      p = p.slice(0, arrowIdx);
    }
    p = p.replace(/^\.\//, '');
    if (p) {
      paths.push(p);
    }
  }
  return paths;
}

function findDebFilesRecursive(rootDir: string): string[] {
  const results: string[] = [];
  const walk = (dir: string): void => {
    if (!existsSync(dir)) {
      return;
    }
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      const full = join(dir, entry.name);
      if (entry.isDirectory()) {
        walk(full);
      } else if (entry.isFile() && entry.name.endsWith('.deb')) {
        results.push(full);
      }
    }
  };
  if (existsSync(rootDir) && statSync(rootDir).isDirectory()) {
    walk(rootDir);
  }
  return results.sort();
}

export function loadLocalDebs(artifactsDir: string): LocalDebRecord[] {
  const files = findDebFilesRecursive(artifactsDir);
  const records: LocalDebRecord[] = [];
  for (const fullPath of files) {
    const ctrlRes = spawnSync('dpkg-deb', ['-f', fullPath], { encoding: 'utf-8' });
    if (ctrlRes.status !== 0) {
      throw new Error(`dpkg-deb -f failed for ${fullPath}: ${ctrlRes.stderr?.trim()}`);
    }
    const control = ctrlRes.stdout || '';
    const filename = basename(fullPath);
    const rel = parseControlRelations(
      control,
      filename.split('_')[0] || '',
      extractFilenameDebVersion(filename),
    );
    const paths = extractDebPathsFromArchive(fullPath);
    const relDir = relative(artifactsDir, fullPath);
    const archGroup = relDir.includes('/') ? relDir.split('/')[0] || 'default' : 'default';
    records.push({
      path: fullPath,
      filename,
      control,
      rel,
      paths,
      archGroup,
    });
  }
  return records;
}

export function parsePublishedPackagesMap(
  suite: string,
  entries: Map<string, PrecomputedAptEntry>,
): PublishedPackageMeta[] {
  const results: PublishedPackageMeta[] = [];
  for (const entry of entries.values()) {
    const rel = parseControlRelations(
      entry.controlInfo,
      entry.debName.split('_')[0] || '',
      extractFilenameDebVersion(entry.debName),
    );
    if (!rel.pkg) {
      continue;
    }
    results.push({
      pkg: rel.pkg,
      version: rel.version,
      arch: rel.arch,
      filename: entry.debName,
      suite,
      rel,
    });
  }
  return results;
}

async function fetchReleaseAsset(
  suite: string,
  assetName: string,
  ghToken: string,
): Promise<Buffer | null> {
  const viewRes = spawnSync('gh', ['release', 'view', suite, '--json', 'assets'], {
    encoding: 'utf-8',
  });
  if (viewRes.status !== 0) {
    const errMsg = (viewRes.stderr || viewRes.error?.message || '').trim();
    if (/release not found|not found/i.test(errMsg)) {
      return null;
    }
    throw new Error(
      `Failed to query release '${suite}' for asset '${assetName}': ${errMsg || `exit ${viewRes.status}`}`,
    );
  }
  let assets: Array<{ name?: string; url?: string; browser_download_url?: string }>;
  try {
    const parsed = JSON.parse(viewRes.stdout || '{}') as {
      assets?: Array<{ name?: string; url?: string; browser_download_url?: string }>;
    };
    assets = parsed.assets || [];
  } catch (err) {
    throw new Error(
      `Failed to parse release metadata JSON for '${suite}': ${err instanceof Error ? err.message : String(err)}`,
      { cause: err },
    );
  }
  const asset = assets.find((a) => a.name === assetName);
  if (!asset) {
    return null;
  }
  const url = ghToken && asset.url ? asset.url : asset.browser_download_url;
  if (!url) {
    throw new Error(`Asset '${assetName}' in release '${suite}' has no downloadable URL.`);
  }
  const headers: Record<string, string> = ghToken
    ? { Authorization: `Bearer ${ghToken}`, Accept: 'application/octet-stream' }
    : {};
  const resp = await fetch(url, { headers });
  if (!resp.ok) {
    throw new Error(
      `Failed to download asset '${assetName}' from release '${suite}': HTTP ${resp.status} ${resp.statusText}`.trim(),
    );
  }
  return Buffer.from(await resp.arrayBuffer());
}

export async function fetchPublishedState(
  suites: readonly string[] = APT_SUITES,
): Promise<PublishedState> {
  const ghToken = process.env.GH_TOKEN || process.env.GITHUB_TOKEN || '';
  const packages: PublishedPackageMeta[] = [];
  const fileIndex: DebFileIndex = {};

  for (const suite of suites) {
    const pkgsBuf = await fetchReleaseAsset(suite, 'Packages', ghToken);
    if (pkgsBuf) {
      const parsed = parseAptPackagesIndex(pkgsBuf.toString('utf-8'));
      packages.push(...parsePublishedPackagesMap(suite, parsed));
    }

    const fileIdxBuf = await fetchReleaseAsset(suite, FILE_INDEX_ASSET_NAME, ghToken);
    if (fileIdxBuf) {
      try {
        const decompressed = Buffer.from(Bun.gunzipSync(new Uint8Array(fileIdxBuf))).toString(
          'utf-8',
        );
        const parsedIdx = JSON.parse(decompressed) as DebFileIndex;
        Object.assign(fileIndex, parsedIdx);
      } catch (err) {
        throw new Error(
          `Failed to parse ${FILE_INDEX_ASSET_NAME} from '${suite}': ${err instanceof Error ? err.message : String(err)}`,
          { cause: err },
        );
      }
    }
  }

  return { packages, fileIndex };
}

function queryReleaseAssetNamesFallback(parentPkg: string): string[] | null {
  for (let attempt = 1; attempt <= 2; attempt++) {
    const res = spawnSync(
      'gh',
      ['release', 'view', parentPkg, '--json', 'assets', '--jq', '.assets[].name'],
      {
        encoding: 'utf-8',
      },
    );
    if (res.status === 0) {
      return (res.stdout || '')
        .split(/\r?\n/)
        .map((s) => s.trim())
        .filter(Boolean);
    }
    const errMsg = (res.stderr || '').trim();
    if (/release not found|not found/i.test(errMsg)) {
      return [];
    }
    if (attempt < 2) {
      spawnSync('sleep', ['2']);
    }
  }
  return null;
}

function parseArg(args: string[], flag: string): string | undefined {
  const idx = args.indexOf(flag);
  if (idx !== -1 && idx + 1 < args.length) {
    return args[idx + 1];
  }
  return undefined;
}

async function main(): Promise<void> {
  const args = process.argv.slice(2);
  const mode = args[0] || '';

  if (mode === 'preflight') {
    const baseSha = parseArg(args, '--base');
    const headSha = parseArg(args, '--head');
    if (!baseSha || !headSha) {
      console.error('Usage: bun scripts/cli/upload_test.ts preflight --base <sha> --head <sha>');
      process.exit(1);
    }
    const repoRoot = resolve('.');
    const targets = collectChangedRecipeTargets(repoRoot, baseSha, headSha);
    if (targets.length === 0) {
      console.log('✓ No modified packages detected.');
      return;
    }

    const published = await fetchPublishedState();
    const errors = checkPreflightTargets(targets, published, queryReleaseAssetNamesFallback);
    if (errors.length > 0) {
      for (const err of errors) {
        console.error(`::error::${err}`);
      }
      process.exit(1);
    }
    for (const t of targets) {
      console.log(`✓ ${t.pkg} ${t.debVersion} (parent: ${t.parentPkg}) is valid for upload.`);
    }
    return;
  }

  if (mode === 'artifacts') {
    const dir = parseArg(args, '--dir') || 'artifacts';
    const localDebs = loadLocalDebs(dir);
    if (localDebs.length === 0) {
      console.log(`✓ No .deb artifacts found under '${dir}'.`);
      return;
    }

    const published = await fetchPublishedState();
    const errors: string[] = [];

    for (const deb of localDebs) {
      errors.push(...validateLocalDebControlAndPaths(deb));
    }
    errors.push(...checkLocalFileConflicts(localDebs));
    errors.push(...checkPublishedCollisionsAndVersions(localDebs, published));
    errors.push(...checkPlatformIndependentConsistency(localDebs));

    if (errors.length > 0) {
      for (const err of errors) {
        console.error(`::error::${err}`);
      }
      process.exit(1);
    }

    console.log(
      `✓ Upload test passed for ${localDebs.length} artifact(s) (control, filenames, versions, local & published file conflicts, _all.deb consistency).`,
    );
    return;
  }

  console.error('Usage: bun scripts/cli/upload_test.ts <preflight|artifacts> [options]');
  process.exit(1);
}

if (import.meta.main) {
  await main();
}
