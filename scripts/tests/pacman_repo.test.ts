import { expect, test } from 'bun:test';
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import {
  buildPacmanPackage,
  generatePacmanRepo,
  inspectPacmanArchive,
  parsePkgInfo,
  renderAlpmDesc,
  renderAlpmFiles,
} from '../builders/pacman.ts';
import { isPackageReleaseTag } from '../cli/prune.ts';
import type { PackageRecipe } from '../core/types.ts';

function makeRecipe(): PackageRecipe {
  return {
    name: 'hello-pac',
    version: '1.2.3',
    revision: 0,
    epoch: 0,
    description: 'Sample package for ALPM repo tests',
    license: 'MIT',
    homepage: 'https://example.org/hello-pac',
    maintainer: 'RepoExe <repoexe@orgexe.github.io>',
    arch: 'aarch64',
    deps: ['zlib>=1.2'],
    state_hash: '0123456789abcdef',
  } as PackageRecipe;
}

test('parsePkgInfo parses single and repeated keys', () => {
  const info = parsePkgInfo(`
# comment
pkgname = hello
pkgver = 1.2.3-1
pkgdesc = Hello world
arch = aarch64
size = 4096
license = MIT
license = Apache-2.0
depend = zlib>=1.2
depend = openssl
`);

  expect(info.pkgname).toBe('hello');
  expect(info.pkgver).toBe('1.2.3-1');
  expect(info.arch).toBe('aarch64');
  expect(info.license).toEqual(['MIT', 'Apache-2.0']);
  expect(info.depend).toEqual(['zlib>=1.2', 'openssl']);
});

test('parsePkgInfo throws when required fields are missing', () => {
  expect(() => parsePkgInfo('pkgname = only-name\n')).toThrow();
});

function hasCommand(cmd: string): boolean {
  try {
    execFileSync('which', [cmd], { stdio: 'ignore' });
    return true;
  } catch {
    return false;
  }
}

test('generatePacmanRepo creates valid ALPM db and files archives', () => {
  if (!hasCommand('bsdtar') || !hasCommand('gzip')) {
    return;
  }
  const tmp = mkdtempSync(join(tmpdir(), 'pacman-repo-test-'));
  try {
    const stageDir = join(tmp, 'stage');
    const pkgOut = join(tmp, 'pkgs');
    const repoOut = join(tmp, 'repos');
    mkdirSync(join(stageDir, 'data/data/com.termux/files/usr/bin'), { recursive: true });
    writeFileSync(
      join(stageDir, 'data/data/com.termux/files/usr/bin/hello-pac'),
      '#!/bin/sh\necho hi\n',
      { mode: 0o755 },
    );

    const recipe = makeRecipe();
    const relPkgPath = buildPacmanPackage(recipe, stageDir, pkgOut, 'aarch64', {
      buildDate: 1700000000,
    });
    const absPkgPath = join(process.cwd(), relPkgPath);
    const pkgPath = existsSync(absPkgPath) ? absPkgPath : join(pkgOut, relPkgPath);

    const entry = inspectPacmanArchive(pkgPath);
    expect(entry.info.pkgname).toBe('hello-pac');
    expect(entry.info.pkgver).toBe('1.2.3-1');
    expect(entry.files.some((f) => f.endsWith('bin/hello-pac'))).toBeTrue();

    const desc = renderAlpmDesc(entry);
    expect(desc).toContain('%FILENAME%\nhello-pac-1.2.3-1-aarch64.pkg.tar.zst');
    expect(desc).toContain('%NAME%\nhello-pac');
    expect(desc).toContain('%SHA256SUM%');
    expect(desc).toContain('%DEPENDS%\nzlib>=1.2');

    const filesTxt = renderAlpmFiles(entry);
    expect(filesTxt).toContain('%FILES%');
    expect(filesTxt).toContain('hello-pac');

    const repoDir = generatePacmanRepo(repoOut, 'main', [pkgPath]);
    expect(existsSync(join(repoDir, 'pacman-main.db.tar.gz'))).toBeTrue();
    expect(existsSync(join(repoDir, 'pacman-main.db'))).toBeTrue();
    expect(existsSync(join(repoDir, 'pacman-main.files.tar.gz'))).toBeTrue();
    expect(existsSync(join(repoDir, 'pacman-main.files'))).toBeTrue();

    const dbDesc = execFileSync(
      'bsdtar',
      ['-xOf', join(repoDir, 'pacman-main.db'), 'hello-pac-1.2.3-1/desc'],
      { encoding: 'utf-8' },
    );
    expect(dbDesc).toContain('%NAME%\nhello-pac');
    expect(dbDesc).toContain('%MD5SUM%\n');

    const dbFiles = execFileSync(
      'bsdtar',
      ['-xOf', join(repoDir, 'pacman-main.files'), 'hello-pac-1.2.3-1/files'],
      { encoding: 'utf-8' },
    );
    expect(dbFiles).toContain('%FILES%');
    expect(
      readFileSync(join(repoDir, 'pacman-main.db')).equals(
        readFileSync(join(repoDir, 'pacman-main.db.tar.gz')),
      ),
    ).toBeTrue();
  } finally {
    rmSync(tmp, { recursive: true, force: true });
  }
});

test('isPackageReleaseTag ignores pacman-* metadata suite tags', () => {
  const pkgDir = mkdtempSync(join(tmpdir(), 'pacman-prune-test-'));
  try {
    expect(
      isPackageReleaseTag(
        { tag_name: 'pacman-main', assets: [{ name: 'pacman-main.db' }] },
        pkgDir,
      ),
    ).toBeFalse();
    expect(
      isPackageReleaseTag({ tag_name: 'pacman-gui', assets: [{ name: 'pacman-gui.db' }] }, pkgDir),
    ).toBeFalse();
    expect(isPackageReleaseTag({ tag_name: 'pacman', assets: [] }, pkgDir)).toBeFalse();
  } finally {
    rmSync(pkgDir, { recursive: true, force: true });
  }
});

test('generatePacmanRepo merges existing DB, replaces upgraded pkg, and drops disallowed entries', () => {
  if (!hasCommand('bsdtar') || !hasCommand('gzip')) {
    return;
  }
  const tmp = mkdtempSync(join(tmpdir(), 'pacman-repo-merge-test-'));
  try {
    const pkgOut = join(tmp, 'pkgs');
    const buildPkg = (name: string, version: string, revision = 0): string => {
      const stageDir = join(tmp, `stage-${name}-${version}-${revision}`);
      mkdirSync(join(stageDir, 'data/data/com.termux/files/usr/bin'), { recursive: true });
      writeFileSync(
        join(stageDir, `data/data/com.termux/files/usr/bin/${name}`),
        `#!/bin/sh\necho ${name} ${version}\n`,
        { mode: 0o755 },
      );
      const recipe = {
        ...makeRecipe(),
        name,
        version,
        revision,
      } as PackageRecipe;
      const rel = buildPacmanPackage(recipe, stageDir, pkgOut, 'aarch64', {
        buildDate: 1700000000,
      });
      const abs = join(process.cwd(), rel);
      return existsSync(abs) ? abs : join(pkgOut, rel);
    };

    const alphaV1 = buildPkg('alpha', '1.0.0', 0);
    const betaV1 = buildPkg('beta', '1.0.0', 0);
    const gammaV1 = buildPkg('gamma', '1.0.0', 0);
    const alphaV2 = buildPkg('alpha', '2.0.0', 0);

    const initialOut = join(tmp, 'repos-initial');
    const initialDir = generatePacmanRepo(initialOut, 'main', [alphaV1, betaV1, gammaV1]);

    const mergedOut = join(tmp, 'repos-merged');
    const mergedDir = generatePacmanRepo(mergedOut, 'main', [alphaV2], {
      existingDbPath: join(initialDir, 'pacman-main.db'),
      existingFilesPath: join(initialDir, 'pacman-main.files'),
      allowedFilenames: new Set([
        'alpha-2.0.0-1-aarch64.pkg.tar.zst',
        'beta-1.0.0-1-aarch64.pkg.tar.zst',
      ]),
    });

    const entries = execFileSync('bsdtar', ['-tf', join(mergedDir, 'pacman-main.db')], {
      encoding: 'utf-8',
    })
      .trim()
      .split('\n')
      .filter((line) => line.endsWith('/desc'))
      .map((line) => line.replace('/desc', ''))
      .sort();

    expect(entries).toEqual(['alpha-2.0.0-1', 'beta-1.0.0-1']);
  } finally {
    rmSync(tmp, { recursive: true, force: true });
  }
});
