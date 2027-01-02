import { afterEach, describe, expect, test } from 'bun:test';
import { existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { parseRecipe } from '../core/parser.ts';
import { runTermuxMassage } from '../core/termux_massage.ts';
import { findForbiddenRepoExeVars, loadTermuxBuildSh } from '../core/termux_sh_loader.ts';

const tempDirs: string[] = [];

function makeTempDir(prefix: string): string {
  const dir = mkdtempSync(join(tmpdir(), prefix));
  tempDirs.push(dir);
  return dir;
}

afterEach(() => {
  while (tempDirs.length > 0) {
    const d = tempDirs.pop();
    if (d) {
      rmSync(d, { recursive: true, force: true });
    }
  }
});

describe('termux_sh_loader', () => {
  test('parses pure Termux build.sh, subpackage, and optional repoexe.ts sidecar', () => {
    const root = makeTempDir('repoexe-termux-loader-');
    const pkgDir = join(root, 'demo-pkg');
    mkdirSync(pkgDir, { recursive: true });

    writeFileSync(
      join(pkgDir, 'build.sh'),
      `TERMUX_PKG_HOMEPAGE=https://example.org/demo
TERMUX_PKG_DESCRIPTION="Demo package for RepoExe"
TERMUX_PKG_LICENSE="MIT"
TERMUX_PKG_MAINTAINER="@SjnExe"
TERMUX_PKG_VERSION="1:2.3.4"
TERMUX_PKG_REVISION=2
TERMUX_PKG_SRCURL="https://example.org/demo-\${TERMUX_PKG_VERSION#*:}.tar.gz"
TERMUX_PKG_SHA256="abcdef0123456789"
TERMUX_PKG_DEPENDS="libc++, zlib (>= 1.2)"
TERMUX_PKG_BUILD_DEPENDS="cmake"
TERMUX_PKG_AUTO_UPDATE=true
TERMUX_PKG_BLACKLISTED_ARCHES="i686"
`,
    );

    writeFileSync(
      join(pkgDir, 'demo-pkg-extra.subpackage.sh'),
      `TERMUX_SUBPKG_DESCRIPTION="Extra data for demo-pkg"
TERMUX_SUBPKG_INCLUDE="share/demo/"
TERMUX_SUBPKG_PLATFORM_INDEPENDENT=true
`,
    );

    writeFileSync(
      join(pkgDir, 'repoexe.ts'),
      `export default {
  component: 'gui',
  interface: 'gui',
  tags: ['role::program'],
  formats: ['apt', 'pacman'],
  heavy_build: true,
};\n`,
    );

    const recipe = loadTermuxBuildSh(pkgDir, root, false);
    expect(recipe.name).toBe('demo-pkg');
    expect(recipe.epoch).toBe(1);
    expect(recipe.version).toBe('2.3.4');
    expect(recipe.revision).toBe(2);
    expect(recipe.license).toBe('MIT');
    expect(recipe.homepage).toBe('https://example.org/demo');
    expect(recipe.arches).toEqual(['aarch64', 'arm', 'x86_64']);
    expect(recipe.deps).toEqual(['libc++', 'zlib (>= 1.2)']);
    expect(recipe.build_deps).toEqual(['libc++', 'zlib (>= 1.2)', 'cmake']);
    expect(recipe.auto_update).toBe(true);
    expect(recipe.component).toBe('gui');
    expect(recipe.interface).toBe('gui');
    expect(recipe.formats).toEqual(['apt', 'pacman']);
    expect(recipe.heavy_build).toBe(true);
    expect(recipe.subpackages?.['demo-pkg-extra']?.arch).toBe('all');
    expect(recipe.subpackages?.['demo-pkg-extra']?.include).toEqual(['share/demo/']);

    // parseRecipe() auto-detects build.sh directories
    const viaParser = parseRecipe(pkgDir);
    expect(viaParser.name).toBe('demo-pkg');
    expect(viaParser.version).toBe('2.3.4');
  });

  test('rejects forbidden REPOEXE_* variables inside pure build.sh', () => {
    const hits = findForbiddenRepoExeVars(`
TERMUX_PKG_VERSION="1.0"
REPOEXE_HEAVY_BUILD=true
export REPOEXE_TAGS="foo"
`);
    expect(hits).toEqual(['REPOEXE_HEAVY_BUILD', 'REPOEXE_TAGS']);

    const root = makeTempDir('repoexe-termux-forbid-');
    const pkgDir = join(root, 'bad-pkg');
    mkdirSync(pkgDir, { recursive: true });
    writeFileSync(join(pkgDir, 'build.sh'), `TERMUX_PKG_VERSION="1.0"\nREPOEXE_INTERFACE=gui\n`);
    expect(() => loadTermuxBuildSh(pkgDir, root, false)).toThrow(/Forbidden RepoExe variable/);
  });
});

describe('runTermuxMassage', () => {
  test('removes .la, charset.alias, and share/info/dir', () => {
    const stage = makeTempDir('repoexe-massage-');
    const prefixRoot = join(stage, 'data/data/com.termux/files/usr');
    mkdirSync(join(prefixRoot, 'lib'), { recursive: true });
    mkdirSync(join(prefixRoot, 'share/info'), { recursive: true });

    const laFile = join(prefixRoot, 'lib', 'libfoo.la');
    const aliasFile = join(prefixRoot, 'lib', 'charset.alias');
    const infoDir = join(prefixRoot, 'share/info', 'dir');
    const keepSo = join(prefixRoot, 'lib', 'libfoo.so');

    writeFileSync(laFile, 'libtool');
    writeFileSync(aliasFile, 'alias');
    writeFileSync(infoDir, 'dir');
    writeFileSync(keepSo, 'so');

    const res = runTermuxMassage(stage, { skipElfCleaner: true });
    expect(res.removedFiles.length).toBe(3);
    expect(existsSync(laFile)).toBe(false);
    expect(existsSync(aliasFile)).toBe(false);
    expect(existsSync(infoDir)).toBe(false);
    expect(existsSync(keepSo)).toBe(true);
  });
});
