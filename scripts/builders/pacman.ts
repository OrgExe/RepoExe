import { execFileSync, spawnSync } from 'node:child_process';
import {
  copyFileSync,
  existsSync,
  lstatSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  statSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { basename, join, relative, resolve } from 'node:path';

import {
  type DependencyClause,
  filterDepsForArch,
  parseDependencyList,
  type VersionOperator,
} from '../core/dependencies.ts';
import { parseRecipe, resolveRecipeFile } from '../core/parser.ts';
import {
  createGhReleaseApiClient,
  publishReleaseAssetsAtomic,
  type UploadFileEntry,
} from '../core/release_upload.ts';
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
    const finalArgs: string[] = [
      '--zstd',
      '--options',
      'zstd:compression-level=19,zstd:threads=0',
      '-cf',
      outPath,
      '-C',
      metaDir,
      ...finalEntries,
    ];
    if (payloadEntries.length > 0) {
      finalArgs.push('-C', absStageDir, ...payloadEntries);
    }

    execFileSync('bsdtar', finalArgs);
    return relative(process.cwd(), outPath) || outPath;
  } finally {
    rmSync(metaDir, { recursive: true, force: true });
  }
}

// --- Pacman Repository Generation & Publishing ---

export const PACMAN_META_ENTRIES = new Set(['.PKGINFO', '.MTREE', '.INSTALL', '.BUILDINFO']);
export const PACMAN_TARGET_ARCHES = ['aarch64', 'armv7h', 'x86_64', 'i686'] as const;

export interface ParsedPkgInfo {
  pkgname: string;
  pkgbase?: string;
  pkgver: string;
  pkgdesc?: string;
  url?: string;
  builddate?: string;
  packager?: string;
  size?: string;
  arch: string;
  license: string[];
  depend: string[];
  optdepend: string[];
  conflict: string[];
  provides: string[];
  replaces: string[];
  makedepend: string[];
  checkdepend: string[];
}

export interface PacmanRepoEntry {
  filename: string;
  pkgPath: string;
  info: ParsedPkgInfo;
  csize: number;
  md5sum: string;
  sha256sum: string;
  pgpSigBase64?: string;
  files: string[];
}

/** Parses `.PKGINFO` key-value lines into a structured object. */
export function parsePkgInfo(raw: string): ParsedPkgInfo {
  const info: ParsedPkgInfo = {
    pkgname: '',
    pkgver: '',
    arch: '',
    license: [],
    depend: [],
    optdepend: [],
    conflict: [],
    provides: [],
    replaces: [],
    makedepend: [],
    checkdepend: [],
  };

  for (const rawLine of raw.split('\n')) {
    const line = rawLine.trim();
    if (!line || line.startsWith('#')) {
      continue;
    }
    const eqIdx = line.indexOf('=');
    if (eqIdx === -1) {
      continue;
    }
    const key = line.slice(0, eqIdx).trim();
    const val = line.slice(eqIdx + 1).trim();
    switch (key) {
      case 'pkgname':
        info.pkgname = val;
        break;
      case 'pkgbase':
        info.pkgbase = val;
        break;
      case 'pkgver':
        info.pkgver = val;
        break;
      case 'pkgdesc':
        info.pkgdesc = val;
        break;
      case 'url':
        info.url = val;
        break;
      case 'builddate':
        info.builddate = val;
        break;
      case 'packager':
        info.packager = val;
        break;
      case 'size':
        info.size = val;
        break;
      case 'arch':
        info.arch = val;
        break;
      case 'license':
        info.license.push(val);
        break;
      case 'depend':
        info.depend.push(val);
        break;
      case 'optdepend':
        info.optdepend.push(val);
        break;
      case 'conflict':
        info.conflict.push(val);
        break;
      case 'provides':
        info.provides.push(val);
        break;
      case 'replaces':
        info.replaces.push(val);
        break;
      case 'makedepend':
        info.makedepend.push(val);
        break;
      case 'checkdepend':
        info.checkdepend.push(val);
        break;
      default:
        break;
    }
  }

  if (!info.pkgname || !info.pkgver || !info.arch) {
    throw new Error(
      `Invalid .PKGINFO: missing required field(s) (pkgname=${info.pkgname}, pkgver=${info.pkgver}, arch=${info.arch})`,
    );
  }
  return info;
}

/**
 * Reads only `.PKGINFO` from a `.pkg.tar.zst` archive to extract its `pkgname` without hashing or
 * listing payload files.
 */
function readPacmanPkgName(pkgPath: string): string {
  const absPath = resolve(pkgPath);
  if (!existsSync(absPath)) {
    throw new Error(`Pacman package not found: ${pkgPath}`);
  }
  const pkgInfoRaw = execFileSync('bsdtar', ['-xOf', absPath, '.PKGINFO'], {
    encoding: 'utf-8',
    maxBuffer: 16 * 1024 * 1024,
  });
  return parsePkgInfo(pkgInfoRaw).pkgname;
}

/** Extracts `.PKGINFO` and payload file listing from a `.pkg.tar.zst` package archive. */
export function inspectPacmanArchive(pkgPath: string): PacmanRepoEntry {
  const absPath = resolve(pkgPath);
  if (!existsSync(absPath)) {
    throw new Error(`Pacman package not found: ${pkgPath}`);
  }

  const pkgInfoRaw = execFileSync('bsdtar', ['-xOf', absPath, '.PKGINFO'], {
    encoding: 'utf-8',
    maxBuffer: 16 * 1024 * 1024,
  });
  const info = parsePkgInfo(pkgInfoRaw);

  const fileListRaw = execFileSync('bsdtar', ['-tf', absPath], {
    encoding: 'utf-8',
    maxBuffer: 64 * 1024 * 1024,
  });
  const files = fileListRaw
    .split('\n')
    .map((f) => f.trim().replace(/^\.\//, ''))
    .filter((f) => f.length > 0 && !PACMAN_META_ENTRIES.has(f))
    .sort();

  const data = readFileSync(absPath);
  const csize = data.length;
  const md5sum = new Bun.CryptoHasher('md5').update(data).digest('hex');
  const sha256sum = new Bun.CryptoHasher('sha256').update(data).digest('hex');

  const sigPath = `${absPath}.sig`;
  const pgpSigBase64 = existsSync(sigPath) ? readFileSync(sigPath).toString('base64') : undefined;

  return {
    filename: basename(absPath),
    pkgPath: absPath,
    info,
    csize,
    md5sum,
    sha256sum,
    pgpSigBase64,
    files,
  };
}

function formatField(name: string, values: string[] | string | undefined): string[] {
  if (values === undefined) {
    return [];
  }
  const list = Array.isArray(values) ? values : [values];
  const nonEmpty = list.filter((v) => v.length > 0);
  if (nonEmpty.length === 0) {
    return [];
  }
  return [`%${name}%`, ...nonEmpty, ''];
}

/** Renders an ALPM database `desc` file for a package entry. */
export function renderAlpmDesc(entry: PacmanRepoEntry): string {
  const { info } = entry;
  const lines: string[] = [
    ...formatField('FILENAME', entry.filename),
    ...formatField('NAME', info.pkgname),
    ...formatField('BASE', info.pkgbase || info.pkgname),
    ...formatField('VERSION', info.pkgver),
    ...formatField('DESC', info.pkgdesc),
    ...formatField('CSIZE', String(entry.csize)),
    ...formatField('ISIZE', info.size || '0'),
    ...formatField('MD5SUM', entry.md5sum),
    ...formatField('SHA256SUM', entry.sha256sum),
    ...formatField('PGPSIG', entry.pgpSigBase64),
    ...formatField('URL', info.url),
    ...formatField('LICENSE', info.license),
    ...formatField('ARCH', info.arch),
    ...formatField('BUILDDATE', info.builddate),
    ...formatField('PACKAGER', info.packager),
    ...formatField('REPLACES', info.replaces),
    ...formatField('CONFLICTS', info.conflict),
    ...formatField('PROVIDES', info.provides),
    ...formatField('DEPENDS', info.depend),
    ...formatField('OPTDEPENDS', info.optdepend),
    ...formatField('MAKEDEPENDS', info.makedepend),
    ...formatField('CHECKDEPENDS', info.checkdepend),
  ];
  return lines.join('\n');
}

/** Renders an ALPM database `files` file for a package entry. */
export function renderAlpmFiles(entry: PacmanRepoEntry): string {
  if (entry.files.length === 0) {
    return '%FILES%\n';
  }
  return `%FILES%\n${entry.files.join('\n')}\n`;
}

/**
 * Resolves a GPG signing fingerprint from `GPG_PRIVATE_KEY` (or repo keyring fallback). Returns
 * `undefined` when no key is available.
 */
export function resolveGpgSigningFingerprint(): string | undefined {
  const gpgPrivKey = process.env.GPG_PRIVATE_KEY;
  if (gpgPrivKey) {
    const importRes = spawnSync('gpg', ['--batch', '--status-fd', '1', '--import'], {
      input: gpgPrivKey,
      encoding: 'utf-8',
    });
    if (importRes.status === 0 && importRes.stdout) {
      const match = importRes.stdout.match(/\[GNUPG:\]\s+IMPORT_OK\s+\d+\s+([0-9A-Fa-f]{16,40})/);
      if (match) {
        return match[1];
      }
    }
    throw new Error(
      'GPG_PRIVATE_KEY is set but key import or signing fingerprint extraction failed.',
    );
  }
  return undefined;
}

/** Creates a detached binary `.sig` signature next to `filePath`. */
export function signFileDetached(filePath: string, fingerprint?: string): string {
  const sigPath = `${filePath}.sig`;
  if (existsSync(sigPath)) {
    rmSync(sigPath, { force: true });
  }
  const args = ['--batch', '--yes', '--detach-sign'];
  if (fingerprint) {
    args.push('--local-user', fingerprint);
  }
  args.push('-o', sigPath, filePath);
  const res = spawnSync('gpg', args, { encoding: 'utf-8' });
  if (res.status !== 0 || !existsSync(sigPath)) {
    throw new Error(`Failed to GPG-sign ${filePath}: ${res.stderr || res.stdout}`);
  }
  return sigPath;
}

export function parseAlpmDescField(descContent: string, field: string): string | undefined {
  const marker = `%${field}%`;
  const lines = descContent.split(/\r?\n/);
  for (let i = 0; i < lines.length; i++) {
    if (lines[i].trim() === marker && i + 1 < lines.length) {
      const value = lines[i + 1].trim();
      return value || undefined;
    }
  }
  return undefined;
}

function readAlpmDbFilenames(dbPath: string): Set<string> {
  const filenames = new Set<string>();
  if (!existsSync(dbPath)) {
    return filenames;
  }
  const stage = mkdtempSync(join(tmpdir(), 'repoexe-pacman-read-db-'));
  try {
    execFileSync('bsdtar', ['-xf', dbPath, '-C', stage]);
    for (const entry of readdirSync(stage, { withFileTypes: true })) {
      if (!entry.isDirectory()) {
        continue;
      }
      const descPath = join(stage, entry.name, 'desc');
      if (!existsSync(descPath)) {
        continue;
      }
      const filename = parseAlpmDescField(readFileSync(descPath, 'utf-8'), 'FILENAME');
      if (filename) {
        filenames.add(filename);
      }
    }
  } finally {
    rmSync(stage, { recursive: true, force: true });
  }
  return filenames;
}

/**
 * Generates a Pacman repository directory (`pacman-<component>`) containing:
 *
 * - `pacman-<component>.db.tar.gz` and `pacman-<component>.db`
 * - `pacman-<component>.files.tar.gz` and `pacman-<component>.files`
 * - Detached `.sig` files when signing is enabled.
 */
export function generatePacmanRepo(
  outputDir: string,
  component: string,
  packagePaths: string[],
  options?: {
    arch?: string;
    requireSigned?: boolean;
    signingFingerprint?: string;
    emitTarGzAliases?: boolean;
    existingDbPath?: string;
    existingFilesPath?: string;
    allowedFilenames?: Set<string>;
  },
): string {
  const repoName = `pacman-${component}`;
  const dirNameTag = options?.arch ? `${repoName}-${options.arch}` : repoName;
  const repoDir = join(outputDir, dirNameTag);
  mkdirSync(repoDir, { recursive: true });

  const entries = packagePaths
    .map((p) => inspectPacmanArchive(p))
    .sort((a, b) => {
      const nameCmp = a.info.pkgname.localeCompare(b.info.pkgname);
      if (nameCmp !== 0) {
        return nameCmp;
      }
      return a.info.arch.localeCompare(b.info.arch);
    });

  const dbStage = mkdtempSync(join(tmpdir(), 'repoexe-pacman-db-'));
  const filesStage = mkdtempSync(join(tmpdir(), 'repoexe-pacman-files-'));

  try {
    const newPkgNames = new Set(entries.map((e) => e.info.pkgname));
    const newFilenames = new Set(entries.map((e) => e.filename));
    const dbEntryDirs: string[] = [];

    if (options?.existingDbPath && existsSync(options.existingDbPath)) {
      execFileSync('bsdtar', ['-xf', options.existingDbPath, '-C', dbStage]);
      if (options.existingFilesPath && existsSync(options.existingFilesPath)) {
        execFileSync('bsdtar', ['-xf', options.existingFilesPath, '-C', filesStage]);
      }

      for (const dirent of readdirSync(dbStage, { withFileTypes: true })) {
        if (!dirent.isDirectory()) {
          continue;
        }
        const descPath = join(dbStage, dirent.name, 'desc');
        if (!existsSync(descPath)) {
          continue;
        }
        const descContent = readFileSync(descPath, 'utf-8');
        const existingName = parseAlpmDescField(descContent, 'NAME');
        const existingFile = parseAlpmDescField(descContent, 'FILENAME');
        const replaced = Boolean(existingName && newPkgNames.has(existingName));
        const disallowed = Boolean(
          options.allowedFilenames &&
          existingFile &&
          !options.allowedFilenames.has(existingFile) &&
          !newFilenames.has(existingFile),
        );
        if (replaced || disallowed) {
          rmSync(join(dbStage, dirent.name), { recursive: true, force: true });
          rmSync(join(filesStage, dirent.name), { recursive: true, force: true });
        } else {
          dbEntryDirs.push(dirent.name);
        }
      }
    }

    for (const entry of entries) {
      const dirName = `${entry.info.pkgname}-${entry.info.pkgver}`;
      const dbEntryDir = join(dbStage, dirName);
      const filesEntryDir = join(filesStage, dirName);
      mkdirSync(dbEntryDir, { recursive: true });
      mkdirSync(filesEntryDir, { recursive: true });

      const descContent = renderAlpmDesc(entry);
      const filesContent = renderAlpmFiles(entry);
      writeFileSync(join(dbEntryDir, 'desc'), descContent, 'utf-8');
      writeFileSync(join(filesEntryDir, 'desc'), descContent, 'utf-8');
      writeFileSync(join(filesEntryDir, 'files'), filesContent, 'utf-8');
      dbEntryDirs.push(dirName);
    }

    const uniqueDirs = Array.from(new Set(dbEntryDirs)).sort();
    const dbTarPath = resolve(repoDir, `${repoName}.db.tar.gz`);
    const dbAliasPath = resolve(repoDir, `${repoName}.db`);
    const filesTarPath = resolve(repoDir, `${repoName}.files.tar.gz`);
    const filesAliasPath = resolve(repoDir, `${repoName}.files`);
    const emitTarGz = options?.emitTarGzAliases !== false;

    if (uniqueDirs.length > 0) {
      execFileSync('bsdtar', ['-czf', dbTarPath, '-C', dbStage, ...uniqueDirs]);
      execFileSync('bsdtar', ['-czf', filesTarPath, '-C', filesStage, ...uniqueDirs]);
    } else {
      execFileSync('bsdtar', ['-czf', dbTarPath, '-T', '/dev/null']);
      execFileSync('bsdtar', ['-czf', filesTarPath, '-T', '/dev/null']);
    }

    copyFileSync(dbTarPath, dbAliasPath);
    copyFileSync(filesTarPath, filesAliasPath);
    if (!emitTarGz) {
      rmSync(dbTarPath, { force: true });
      rmSync(filesTarPath, { force: true });
    }

    const fingerprint =
      options?.signingFingerprint ??
      (process.env.GPG_PRIVATE_KEY ? resolveGpgSigningFingerprint() : undefined);
    const shouldSign = Boolean(fingerprint) || Boolean(options?.requireSigned);

    if (shouldSign) {
      if (!fingerprint) {
        throw new Error(
          'Pacman repository signing is required but no GPG signing fingerprint is available.',
        );
      }
      if (emitTarGz) {
        signFileDetached(dbTarPath, fingerprint);
        signFileDetached(filesTarPath, fingerprint);
      }
      signFileDetached(dbAliasPath, fingerprint);
      signFileDetached(filesAliasPath, fingerprint);
    }

    return repoDir;
  } finally {
    rmSync(dbStage, { recursive: true, force: true });
    rmSync(filesStage, { recursive: true, force: true });
  }
}

/**
 * Publishes generated `pacman-*` directories to their matching GitHub Release tags in parallel,
 * skipping unchanged `.pkg.tar.zst` archives already present on the release.
 */
export async function publishPacmanReleases(
  pacmanReleasesDir: string = join(process.cwd(), 'pacman-releases'),
): Promise<void> {
  if (!existsSync(pacmanReleasesDir)) {
    throw new Error(`Pacman metadata directory not found: ${pacmanReleasesDir}`);
  }
  const suiteDirs = readdirSync(pacmanReleasesDir, { withFileTypes: true })
    .filter((d) => d.isDirectory() && d.name.startsWith('pacman-'))
    .map((d) => d.name)
    .sort();

  // Load snapshot if available so we skip unchanged .pkg.tar.zst uploads without extra API calls.
  const snapshotAssets = new Map<string, Map<string, number>>();
  const snapshotPath = (process.env.RELEASES_SNAPSHOT_PATH || '').trim();
  if (snapshotPath && existsSync(snapshotPath)) {
    try {
      const parsed = JSON.parse(readFileSync(snapshotPath, 'utf-8'));
      if (Array.isArray(parsed)) {
        for (const rel of parsed as Array<{
          tag_name?: string;
          assets?: Array<{ name?: string; size?: number; state?: string }>;
        }>) {
          if (!rel.tag_name?.startsWith('pacman-')) {
            continue;
          }
          const m = new Map<string, number>();
          for (const a of rel.assets || []) {
            if (a.name && typeof a.size === 'number' && (!a.state || a.state === 'uploaded')) {
              m.set(a.name, a.size);
            }
          }
          snapshotAssets.set(rel.tag_name, m);
        }
      }
    } catch {}
  }

  const runGh = async (
    args: string[],
  ): Promise<{ status: number; stdout: string; stderr: string }> => {
    const proc = Bun.spawn(['gh', ...args], { stdout: 'pipe', stderr: 'pipe' });
    const [stdout, stderr, status] = await Promise.all([
      new Response(proc.stdout).text(),
      new Response(proc.stderr).text(),
      proc.exited,
    ]);
    return { status, stdout, stderr };
  };

  let nextIdx = 0;
  const concurrency = Math.min(4, suiteDirs.length);
  const errors: string[] = [];
  const client = createGhReleaseApiClient();

  const worker = async (): Promise<void> => {
    while (nextIdx < suiteDirs.length) {
      const tag = suiteDirs[nextIdx++];
      const dirPath = join(pacmanReleasesDir, tag);
      const allFiles = readdirSync(dirPath)
        .filter((f) => !f.startsWith('.'))
        .map((f) => ({ name: f, path: join(dirPath, f) }));
      if (allFiles.length === 0) {
        continue;
      }

      const existingMap = snapshotAssets.get(tag);
      const filesToUpload: UploadFileEntry[] = [];
      let skipped = 0;
      for (const f of allFiles) {
        const isPkg = f.name.endsWith('.pkg.tar.zst');
        if (isPkg && existingMap?.has(f.name)) {
          try {
            const localSize = statSync(f.path).size;
            if (existingMap.get(f.name) === localSize) {
              skipped++;
              continue;
            }
          } catch {}
        }
        filesToUpload.push({
          name: f.name,
          path: f.path,
          atomic: !isPkg,
        });
      }

      if (filesToUpload.length === 0) {
        console.log(`✓ Pacman release '${tag}' already up to date (${skipped} unchanged).`);
        continue;
      }

      try {
        let release = await client.getRelease(tag);
        if (!release) {
          const createRes = await runGh([
            'release',
            'create',
            tag,
            '--title',
            `Pacman Repository (${tag})`,
            '--notes',
            `Automated ALPM repository database for ${tag}.`,
          ]);
          if (createRes.status !== 0) {
            errors.push(
              `Failed to create GitHub release '${tag}': ${createRes.stderr || createRes.stdout}`,
            );
            continue;
          }
          release = await client.getRelease(tag);
          if (!release) {
            errors.push(`Created GitHub release '${tag}' but failed to fetch it via REST API.`);
            continue;
          }
        }

        // If snapshot was unavailable, still skip unchanged `.pkg.tar.zst` assets using live release metadata.
        const effectiveFiles: UploadFileEntry[] = [];
        if (!existingMap) {
          const liveSizes = new Map<string, number>();
          for (const a of release.assets) {
            if (a.name && (!a.state || a.state === 'uploaded')) {
              liveSizes.set(a.name, a.size);
            }
          }
          for (const f of filesToUpload) {
            if (!f.atomic && liveSizes.has(f.name)) {
              try {
                if (liveSizes.get(f.name) === statSync(f.path).size) {
                  skipped++;
                  continue;
                }
              } catch {}
            }
            effectiveFiles.push(f);
          }
        } else {
          effectiveFiles.push(...filesToUpload);
        }

        if (effectiveFiles.length === 0) {
          console.log(`✓ Pacman release '${tag}' already up to date (${skipped} unchanged).`);
          continue;
        }

        const result = await publishReleaseAssetsAtomic(client, release, effectiveFiles);
        const skipNote = skipped > 0 ? `, ${skipped} unchanged skipped` : '';
        const swapNote = result.swapped > 0 ? `, ${result.swapped} swapped` : '';
        const cleanupNote = result.cleanedTmp > 0 ? `, ${result.cleanedTmp} stale tmp cleaned` : '';
        console.log(
          `✓ Published Pacman metadata to GitHub Release '${tag}' (${result.uploaded} uploaded${swapNote}${skipNote}${cleanupNote}).`,
        );
      } catch (err) {
        errors.push(
          `Failed to upload Pacman metadata to release '${tag}': ${err instanceof Error ? err.message : String(err)}`,
        );
      }
    }
  };

  await Promise.all(Array.from({ length: concurrency }, () => worker()));
  if (errors.length > 0) {
    throw new Error(errors.join('\n'));
  }
}

function collectPkgTarZst(dir: string, out: string[]): void {
  if (!existsSync(dir)) {
    return;
  }
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = join(dir, entry.name);
    if (entry.isDirectory()) {
      collectPkgTarZst(full, out);
    } else if (entry.isFile() && entry.name.endsWith('.pkg.tar.zst')) {
      out.push(full);
    }
  }
}

const PACMAN_RELEASE_TAG_RE = /^pacman-([a-z0-9-]+)-(aarch64|armv7h|x86_64|i686)$/;

function loadRemotePacmanReleaseAssets(): Map<string, Set<string>> {
  const result = new Map<string, Set<string>>();
  const snapshotPath = (process.env.RELEASES_SNAPSHOT_PATH || '').trim();
  if (snapshotPath && existsSync(snapshotPath)) {
    try {
      const parsed = JSON.parse(readFileSync(snapshotPath, 'utf-8'));
      if (Array.isArray(parsed)) {
        for (const rel of parsed as Array<{
          tag_name?: string;
          draft?: boolean;
          assets?: Array<{ name?: string; state?: string }>;
        }>) {
          if (rel.draft || !rel.tag_name || !PACMAN_RELEASE_TAG_RE.test(rel.tag_name)) {
            continue;
          }
          const names = new Set<string>();
          for (const a of rel.assets || []) {
            if (a.name && (!a.state || a.state === 'uploaded')) {
              names.add(a.name);
            }
          }
          result.set(rel.tag_name, names);
        }
        return result;
      }
    } catch {}
  }

  const repo = (process.env.GITHUB_REPOSITORY || '').trim();
  if (!repo) {
    return result;
  }
  const res = spawnSync(
    'gh',
    ['api', '--paginate', '--slurp', `repos/${repo}/releases?per_page=100`],
    { encoding: 'utf-8', maxBuffer: 20 * 1024 * 1024 },
  );
  if (res.status !== 0 || !res.stdout) {
    return result;
  }
  try {
    const pages = JSON.parse(res.stdout) as Array<
      Array<{
        tag_name?: string;
        draft?: boolean;
        assets?: Array<{ name?: string; state?: string }>;
      }>
    >;
    for (const page of pages) {
      for (const rel of page) {
        if (rel.draft || !rel.tag_name || !PACMAN_RELEASE_TAG_RE.test(rel.tag_name)) {
          continue;
        }
        const names = new Set<string>();
        for (const a of rel.assets || []) {
          if (a.name && (!a.state || a.state === 'uploaded')) {
            names.add(a.name);
          }
        }
        result.set(rel.tag_name, names);
      }
    }
  } catch {}
  return result;
}

function fetchLivePacmanReleaseAssets(tag: string): Set<string> | null {
  const res = spawnSync(
    'gh',
    ['release', 'view', tag, '--json', 'assets', '--jq', '.assets[].name'],
    { encoding: 'utf-8' },
  );
  if (res.status !== 0) {
    return null;
  }
  const names = new Set<string>();
  for (const line of (res.stdout || '').split('\n')) {
    const name = line.trim();
    if (name) {
      names.add(name);
    }
  }
  return names;
}

function downloadReleaseAssets(tag: string, patterns: string[], destDir: string): boolean {
  if (patterns.length === 0) {
    return true;
  }
  mkdirSync(destDir, { recursive: true });
  const args = ['release', 'download', tag, '--dir', destDir, '--clobber'];
  for (const pattern of patterns) {
    args.push('--pattern', pattern);
  }
  const maxAttempts = 3;
  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    const res = spawnSync('gh', args, { encoding: 'utf-8' });
    if (res.status === 0) {
      return true;
    }
    const detail = (res.stderr || res.error?.message || `exit ${res.status ?? 'unknown'}`).trim();
    console.warn(
      `::warning:: gh release download failed for '${tag}' (attempt ${attempt}/${maxAttempts}): ${detail}`,
    );
    if (attempt < maxAttempts) {
      Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, attempt * 1000);
    }
  }
  return false;
}

/**
 * Scans `artifactsDir` for `.pkg.tar.zst` archives, groups them by repository component and arch
 * (`pacman-<component>-<arch>`), embeds GPG signatures via `%PGPSIG%` inside the `.db` (without
 * uploading standalone `.pkg.tar.zst.sig` or duplicate `.tar.gz` assets), and generates ALPM DBs.
 *
 * When `options.syncRemote` is true, existing `pacman-<component>.{db,files}` archives are fetched
 * and merged so incremental builds preserve all previously published packages, and any remote
 * `.pkg.tar.zst` assets missing from an existing DB are downloaded and re-indexed automatically.
 */
export function buildPacmanReposFromDir(
  artifactsDir: string,
  outDir: string,
  pkgsDir: string = join(process.cwd(), 'pkg'),
  options?: { syncRemote?: boolean },
): string[] {
  const pkgFiles: string[] = [];
  collectPkgTarZst(artifactsDir, pkgFiles);
  const syncRemote = Boolean(options?.syncRemote);
  if (pkgFiles.length === 0 && !syncRemote) {
    return [];
  }

  const byRepoArch = new Map<string, { component: string; arch: string; paths: string[] }>();
  const fingerprint = process.env.GPG_PRIVATE_KEY ? resolveGpgSigningFingerprint() : undefined;
  const tempSigs: string[] = [];
  const tempDirs: string[] = [];

  try {
    for (const pkgPath of pkgFiles) {
      const entry = inspectPacmanArchive(pkgPath);
      const pkgName = entry.info.pkgname;
      let component = 'main';
      const recipePath = resolveRecipeFile(join(pkgsDir, pkgName));
      if (recipePath) {
        try {
          const recipe = parseRecipe(recipePath);
          if (recipe.component) {
            component = recipe.component;
          }
        } catch {}
      }

      const targetArches =
        entry.info.arch === 'any' ? [...PACMAN_TARGET_ARCHES] : [entry.info.arch];

      for (const targetArch of targetArches) {
        const key = `pacman-${component}-${targetArch}`;
        const repoDir = join(outDir, key);
        mkdirSync(repoDir, { recursive: true });
        const destPkg = join(repoDir, basename(pkgPath));
        copyFileSync(pkgPath, destPkg);

        if (fingerprint) {
          tempSigs.push(signFileDetached(destPkg, fingerprint));
        }

        const bucket = byRepoArch.get(key) || { component, arch: targetArch, paths: [] };
        bucket.paths.push(destPkg);
        byRepoArch.set(key, bucket);
      }
    }

    const remoteAssetsByTag = syncRemote
      ? loadRemotePacmanReleaseAssets()
      : new Map<string, Set<string>>();

    for (const tag of remoteAssetsByTag.keys()) {
      if (byRepoArch.has(tag)) {
        continue;
      }
      const match = tag.match(PACMAN_RELEASE_TAG_RE);
      if (match) {
        byRepoArch.set(tag, { component: match[1], arch: match[2], paths: [] });
      }
    }

    const generatedDirs: string[] = [];
    for (const [key, bucket] of Array.from(byRepoArch.entries()).sort(([a], [b]) =>
      a.localeCompare(b),
    )) {
      let existingDbPath: string | undefined;
      let existingFilesPath: string | undefined;
      let allowedFilenames: Set<string> | undefined;
      const mergedPaths = [...bucket.paths];

      if (syncRemote) {
        const remoteAssets = remoteAssetsByTag.get(key);
        if (remoteAssets) {
          const dbName = `pacman-${bucket.component}.db`;
          const filesName = `pacman-${bucket.component}.files`;
          let remotePkgNames = Array.from(remoteAssets).filter((n) => n.endsWith('.pkg.tar.zst'));
          const newBasenames = new Set(bucket.paths.map((p) => basename(p)));
          const syncTmp = mkdtempSync(join(tmpdir(), 'repoexe-pacman-sync-'));
          tempDirs.push(syncTmp);

          const metaPatterns: string[] = [];
          if (remoteAssets.has(dbName)) {
            metaPatterns.push(dbName);
          }
          if (remoteAssets.has(filesName)) {
            metaPatterns.push(filesName);
          }
          if (metaPatterns.length > 0 && downloadReleaseAssets(key, metaPatterns, syncTmp)) {
            const candidateDb = join(syncTmp, dbName);
            const candidateFiles = join(syncTmp, filesName);
            if (existsSync(candidateDb)) {
              existingDbPath = candidateDb;
            }
            if (existsSync(candidateFiles)) {
              existingFilesPath = candidateFiles;
            }
          }

          const existingDbFiles = existingDbPath
            ? readAlpmDbFilenames(existingDbPath)
            : new Set<string>();
          let missingRemotePkgs = remotePkgNames.filter(
            (n) => !existingDbFiles.has(n) && !newBasenames.has(n),
          );

          if (missingRemotePkgs.length > 0) {
            // Re-check live release assets because RELEASES_SNAPSHOT_PATH may be stale if
            // a concurrent main run just pruned or superseded an archive on this tag.
            const liveAssets = fetchLivePacmanReleaseAssets(key);
            if (liveAssets) {
              remotePkgNames = Array.from(liveAssets).filter((n) => n.endsWith('.pkg.tar.zst'));
              const refreshedMissing = remotePkgNames.filter(
                (n) => !existingDbFiles.has(n) && !newBasenames.has(n),
              );
              if (refreshedMissing.length !== missingRemotePkgs.length) {
                console.log(
                  `[pacman] Refreshed live assets for '${key}': ${missingRemotePkgs.length} -> ${refreshedMissing.length} missing archive(s).`,
                );
              }
              missingRemotePkgs = refreshedMissing;
            }
          }

          if (bucket.paths.length === 0 && missingRemotePkgs.length === 0) {
            continue;
          }

          const newPkgNames = new Set(bucket.paths.map((p) => readPacmanPkgName(p)));
          const supersededRemotePkgs = new Set<string>();

          if (missingRemotePkgs.length > 0) {
            console.log(
              `[pacman] Syncing ${missingRemotePkgs.length} missing package(s) into '${key}' DB...`,
            );
            const missingDir = join(syncTmp, 'missing');
            if (downloadReleaseAssets(key, missingRemotePkgs, missingDir)) {
              for (const name of missingRemotePkgs) {
                const fullPath = join(missingDir, name);
                if (!existsSync(fullPath)) {
                  continue;
                }
                const pkgName = readPacmanPkgName(fullPath);
                if (newPkgNames.has(pkgName)) {
                  supersededRemotePkgs.add(name);
                  console.log(
                    `[pacman] Skipping superseded remote package '${name}' for '${key}' (replaced by new build of '${pkgName}').`,
                  );
                  continue;
                }
                if (fingerprint) {
                  tempSigs.push(signFileDetached(fullPath, fingerprint));
                }
                mergedPaths.push(fullPath);
              }
            } else {
              throw new Error(
                `Failed to download missing Pacman archive(s) for '${key}': ${missingRemotePkgs.join(', ')}. Refusing to publish an incomplete DB.`,
              );
            }
          }

          allowedFilenames = new Set([
            ...remotePkgNames.filter((n) => !supersededRemotePkgs.has(n)),
            ...newBasenames,
          ]);
        } else if (bucket.paths.length === 0) {
          continue;
        }
      }

      if (mergedPaths.length === 0 && !existingDbPath) {
        continue;
      }

      const repoDir = generatePacmanRepo(outDir, bucket.component, mergedPaths, {
        arch: bucket.arch,
        signingFingerprint: fingerprint,
        emitTarGzAliases: false,
        existingDbPath,
        existingFilesPath,
        allowedFilenames,
      });
      generatedDirs.push(repoDir);
      console.log(
        `✓ Generated Pacman repo '${repoDir}' (${mergedPaths.length} staged, ${existingDbPath ? 'merged with existing DB' : 'fresh DB'}).`,
      );
    }
    return generatedDirs;
  } finally {
    // Remove temporary standalone .pkg.tar.zst.sig files; signatures are embedded via %PGPSIG% in .db
    for (const sigPath of tempSigs) {
      if (existsSync(sigPath)) {
        rmSync(sigPath, { force: true });
      }
    }
    for (const dir of tempDirs) {
      if (existsSync(dir)) {
        rmSync(dir, { recursive: true, force: true });
      }
    }
  }
}

if (import.meta.main && process.argv.includes('--build')) {
  const dirIdx = process.argv.indexOf('--dir');
  const outIdx = process.argv.indexOf('--out');
  const artifactsDir =
    dirIdx !== -1 && process.argv[dirIdx + 1] ? process.argv[dirIdx + 1] : 'artifacts';
  const outDir =
    outIdx !== -1 && process.argv[outIdx + 1] ? process.argv[outIdx + 1] : 'pacman-releases';
  const repos = buildPacmanReposFromDir(artifactsDir, outDir, join(process.cwd(), 'pkg'), {
    syncRemote: true,
  });
  if (repos.length === 0) {
    console.log('[pacman] All Pacman DBs up to date; skipping Pacman DB generation.');
  }
}
