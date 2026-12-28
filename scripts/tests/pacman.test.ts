import { expect, test } from 'bun:test';
import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import {
  buildPacmanPackage,
  formatPacmanDependencies,
  formatPacmanDescription,
  formatPacmanVersion,
  generatePacmanInstallScript,
  generatePkgInfo,
  getDirectorySizeBytes,
  getPacmanFilename,
  mapArchToPacman,
} from '../builders/pacman.ts';
import { parseDependencyList } from '../core/dependencies.ts';
import type { PackageRecipe } from '../core/types.ts';

function makeRecipe(overrides: Partial<PackageRecipe> = {}): PackageRecipe {
  return {
    name: 'sample',
    version: '1.2.3',
    revision: 0,
    epoch: 0,
    arch: 'aarch64',
    description: 'Short summary\n\nLonger details',
    license: 'MIT',
    homepage: 'https://example.org',
    maintainer: '@tester',
    deps: ['libfoo (>= 1.0)', 'libbar [aarch64]', 'x86-only [x86_64]'],
    recommends: ['libopt'],
    conflicts: ['sample-old'],
    provides: ['sample-virtual'],
    replaces: ['sample-legacy'],
    state_hash: '0123456789abcdef',
    ...overrides,
  } as PackageRecipe;
}

function hasCommand(cmd: string): boolean {
  try {
    execFileSync('which', [cmd], { stdio: 'ignore' });
    return true;
  } catch {
    return false;
  }
}

test('mapArchToPacman maps RepoExe architectures to Termux Pacman names', () => {
  expect(mapArchToPacman('all')).toBe('any');
  expect(mapArchToPacman('aarch64')).toBe('aarch64');
  expect(mapArchToPacman('arm64')).toBe('aarch64');
  expect(mapArchToPacman('arm')).toBe('armv7h');
  expect(mapArchToPacman('x86_64')).toBe('x86_64');
  expect(mapArchToPacman('i686')).toBe('i686');
});

test('formatPacmanVersion normalizes hyphens, tildes, epoch, and strictly increasing pkgrel', () => {
  expect(formatPacmanVersion({ version: '1.2.3', revision: 0, epoch: 0 })).toEqual({
    epoch: 0,
    pkgver: '1.2.3',
    pkgrel: 1,
    fullVersion: '1.2.3-1',
  });
  expect(formatPacmanVersion({ version: '1.2.3', revision: 1, epoch: 0 })).toEqual({
    epoch: 0,
    pkgver: '1.2.3',
    pkgrel: 2,
    fullVersion: '1.2.3-2',
  });
  expect(formatPacmanVersion({ version: '1.4.5-canary.20261216.1', revision: 2 })).toEqual({
    epoch: 0,
    pkgver: '1.4.5.canary.20261216.1',
    pkgrel: 3,
    fullVersion: '1.4.5.canary.20261216.1-3',
  });
  expect(formatPacmanVersion({ version: '2.0~rc1', revision: 3, epoch: 1 })).toEqual({
    epoch: 1,
    pkgver: '2.0rc1',
    pkgrel: 4,
    fullVersion: '1:2.0rc1-4',
  });
});

test('formatPacmanDescription uses the first line only', () => {
  expect(formatPacmanDescription('Short   summary\n\nBody line')).toBe('Short summary');
  expect(formatPacmanDescription(undefined)).toBe('');
});

test('formatPacmanDependencies maps Debian operators, epochs, revisions, and picks primary alternative', () => {
  const clauses = parseDependencyList([
    'alpha (<< 2.0)',
    'beta (>> 1.0-rc1)',
    'gamma (>= 3.0) | gamma-alt',
    'eps (= 1:1.2.3-2)',
    'delta',
  ]);
  expect(formatPacmanDependencies(clauses)).toEqual([
    'alpha<2.0',
    'beta>1.0.rc1',
    'gamma>=3.0',
    'eps=1:1.2.3-3',
    'delta',
  ]);
});

test('generatePkgInfo emits expected metadata and filters arch dependencies', () => {
  const pkgInfo = generatePkgInfo(makeRecipe(), {
    targetArch: 'aarch64',
    installedSizeBytes: 4096,
    buildDate: 1700000000,
  });

  expect(pkgInfo).toContain('pkgname = sample');
  expect(pkgInfo).toContain('pkgver = 1.2.3-1');
  expect(pkgInfo).toContain('pkgdesc = Short summary');
  expect(pkgInfo).toContain('arch = aarch64');
  expect(pkgInfo).toContain('size = 4096');
  expect(pkgInfo).toContain('builddate = 1700000000');
  expect(pkgInfo).toContain('license = MIT');
  expect(pkgInfo).toContain('depend = libfoo>=1.0');
  expect(pkgInfo).toContain('depend = libbar');
  expect(pkgInfo).not.toContain('x86-only');
  expect(pkgInfo).toContain('optdepend = libopt');
  expect(pkgInfo).toContain('conflict = sample-old');
  expect(pkgInfo).toContain('provides = sample-virtual');
  expect(pkgInfo).toContain('replaces = sample-legacy');
});

test('generatePacmanInstallScript maps maintainer scripts with interpreter and dpkg args', () => {
  expect(generatePacmanInstallScript(undefined)).toBeNull();
  const script = generatePacmanInstallScript({
    postinst: '#!/usr/bin/env python3\nprint("configured")',
    prerm: 'echo removing',
  });
  expect(script).toContain('post_install() {');
  expect(script).toContain('#!/usr/bin/env python3');
  expect(script).toContain('print("configured")');
  expect(script).toContain('"$_tmp_script" configure');
  expect(script).toContain('post_upgrade() {');
  expect(script).toContain('"$_tmp_script" configure "$2"');
  expect(script).toContain('pre_remove() {');
  expect(script).toContain('"$_tmp_script" remove');
});

test('getDirectorySizeBytes ignores DEBIAN and recipe metadata at root', () => {
  const dir = mkdtempSync(join(tmpdir(), 'pacman-size-'));
  try {
    mkdirSync(join(dir, 'DEBIAN'), { recursive: true });
    mkdirSync(join(dir, 'bin'), { recursive: true });
    writeFileSync(join(dir, 'DEBIAN', 'control'), 'ignored');
    writeFileSync(join(dir, 'recipe.ts'), 'ignored');
    writeFileSync(join(dir, 'bin', 'hello'), '12345');
    expect(getDirectorySizeBytes(dir)).toBe(5);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('buildPacmanPackage creates a valid .pkg.tar.zst when bsdtar is available', () => {
  if (!hasCommand('bsdtar') || !hasCommand('gzip')) {
    return;
  }
  const tmp = mkdtempSync(join(tmpdir(), 'pacman-build-'));
  try {
    const stageDir = join(tmp, 'stage');
    const outDir = join(tmp, 'out');
    const extractDir = join(tmp, 'extract');
    mkdirSync(join(stageDir, 'data/data/com.termux/files/usr/bin'), { recursive: true });
    mkdirSync(join(stageDir, 'DEBIAN'), { recursive: true });
    mkdirSync(extractDir, { recursive: true });

    writeFileSync(join(stageDir, 'DEBIAN', 'control'), 'Package: sample\n');
    writeFileSync(join(stageDir, 'data/data/com.termux/files/usr/bin/sample'), '#!/bin/sh\n');

    const recipe = makeRecipe({ maintainer_scripts: { postinst: 'echo ok' } });
    const pkgPath = buildPacmanPackage(recipe, stageDir, outDir, 'aarch64', {
      buildDate: 1700000000,
    });
    expect(pkgPath).toContain(getPacmanFilename(recipe, 'aarch64'));

    const archivePath = join(outDir, getPacmanFilename(recipe, 'aarch64'));
    execFileSync('bsdtar', ['-xf', archivePath, '-C', extractDir]);

    const pkgInfo = readFileSync(join(extractDir, '.PKGINFO'), 'utf8');
    expect(pkgInfo).toContain('pkgname = sample');
    expect(readFileSync(join(extractDir, '.INSTALL'), 'utf8')).toContain('post_install()');
    expect(() => readFileSync(join(extractDir, 'DEBIAN', 'control'))).toThrow();
  } finally {
    rmSync(tmp, { recursive: true, force: true });
  }
});
