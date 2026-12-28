import { execFileSync, spawnSync } from 'node:child_process';
import {
  copyFileSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { basename, join, resolve } from 'node:path';

import { parseRecipe } from '../core/parser.ts';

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
    const dbEntryDirs: string[] = [];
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

/** Publishes generated `pacman-*` directories to their matching GitHub Release tags. */
export function publishPacmanReleases(
  pacmanReleasesDir: string = join(process.cwd(), 'pacman-releases'),
): void {
  if (!existsSync(pacmanReleasesDir)) {
    throw new Error(`Pacman metadata directory not found: ${pacmanReleasesDir}`);
  }
  const suiteDirs = readdirSync(pacmanReleasesDir, { withFileTypes: true })
    .filter((d) => d.isDirectory() && d.name.startsWith('pacman-'))
    .map((d) => d.name)
    .sort();

  for (const tag of suiteDirs) {
    const dirPath = join(pacmanReleasesDir, tag);
    const files = readdirSync(dirPath)
      .filter((f) => !f.startsWith('.'))
      .map((f) => join(dirPath, f));
    if (files.length === 0) {
      continue;
    }

    const viewRes = spawnSync('gh', ['release', 'view', tag], { encoding: 'utf-8' });
    if (viewRes.status !== 0) {
      const createRes = spawnSync(
        'gh',
        [
          'release',
          'create',
          tag,
          '--title',
          `Pacman Repository (${tag})`,
          '--notes',
          `Automated ALPM repository database for ${tag}.`,
        ],
        { encoding: 'utf-8' },
      );
      if (createRes.status !== 0) {
        throw new Error(
          `Failed to create GitHub release '${tag}': ${createRes.stderr || createRes.stdout}`,
        );
      }
    }

    const uploadRes = spawnSync('gh', ['release', 'upload', tag, ...files, '--clobber'], {
      encoding: 'utf-8',
    });
    if (uploadRes.status !== 0) {
      throw new Error(
        `Failed to upload Pacman metadata to release '${tag}': ${uploadRes.stderr || uploadRes.stdout}`,
      );
    }
    console.log(`✓ Published Pacman metadata to GitHub Release '${tag}' (${files.length} files).`);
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

/**
 * Scans `artifactsDir` for `.pkg.tar.zst` archives, groups them by `(component, arch)`
 * (`pacman-<component>-<arch>`), embeds GPG signatures via `%PGPSIG%` inside the `.db` (without
 * uploading standalone `.pkg.tar.zst.sig` or duplicate `.tar.gz` assets), and generates ALPM DBs.
 */
export function buildPacmanReposFromDir(
  artifactsDir: string,
  outDir: string,
  pkgsDir: string = join(process.cwd(), 'pkg'),
): string[] {
  const pkgFiles: string[] = [];
  collectPkgTarZst(artifactsDir, pkgFiles);
  if (pkgFiles.length === 0) {
    return [];
  }

  const byRepoArch = new Map<string, { component: string; arch: string; paths: string[] }>();
  const fingerprint = process.env.GPG_PRIVATE_KEY ? resolveGpgSigningFingerprint() : undefined;
  const tempSigs: string[] = [];

  try {
    for (const pkgPath of pkgFiles) {
      const entry = inspectPacmanArchive(pkgPath);
      const pkgName = entry.info.pkgname;
      let component = 'main';
      const recipePath = join(pkgsDir, pkgName, 'recipe.ts');
      if (existsSync(recipePath)) {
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

    const generatedDirs: string[] = [];
    for (const [, bucket] of Array.from(byRepoArch.entries()).sort(([a], [b]) =>
      a.localeCompare(b),
    )) {
      const repoDir = generatePacmanRepo(outDir, bucket.component, bucket.paths, {
        arch: bucket.arch,
        signingFingerprint: fingerprint,
        emitTarGzAliases: false,
      });
      generatedDirs.push(repoDir);
      console.log(`✓ Generated Pacman repo '${repoDir}' (${bucket.paths.length} package(s)).`);
    }
    return generatedDirs;
  } finally {
    // Remove temporary standalone .pkg.tar.zst.sig files; signatures are embedded via %PGPSIG% in .db
    for (const sigPath of tempSigs) {
      if (existsSync(sigPath)) {
        rmSync(sigPath, { force: true });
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
  const repos = buildPacmanReposFromDir(artifactsDir, outDir);
  if (repos.length === 0) {
    console.log('[pacman] No .pkg.tar.zst artifacts found; skipping Pacman DB generation.');
  }
}
