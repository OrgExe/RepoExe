import { afterEach, describe, expect, test } from 'bun:test';

import {
  DEFAULT_MIRRORS,
  getGitMirrorConfigArgs,
  getTermuxMirrorBaseUrls,
  resolveMirrorUrls,
} from '../core/mirrors.ts';

describe('mirrors', () => {
  const originalRepoExeMirrors = process.env.REPOEXE_MIRRORS_JSON;
  const originalTermuxMirrors = process.env.TERMUX_MIRRORS_JSON;
  const originalGitMirrors = process.env.REPOEXE_GIT_MIRRORS_JSON;

  afterEach(() => {
    if (originalRepoExeMirrors === undefined) {
      delete process.env.REPOEXE_MIRRORS_JSON;
    } else {
      process.env.REPOEXE_MIRRORS_JSON = originalRepoExeMirrors;
    }
    if (originalTermuxMirrors === undefined) {
      delete process.env.TERMUX_MIRRORS_JSON;
    } else {
      process.env.TERMUX_MIRRORS_JSON = originalTermuxMirrors;
    }
    if (originalGitMirrors === undefined) {
      delete process.env.REPOEXE_GIT_MIRRORS_JSON;
    } else {
      process.env.REPOEXE_GIT_MIRRORS_JSON = originalGitMirrors;
    }
  });

  test('includes all upstream mirror groups plus termux', () => {
    const expectedGroups = [
      'apache',
      'cpan',
      'debian',
      'freedesktop',
      'gnome',
      'gnu',
      'gnupg',
      'kde',
      'kernel',
      'nongnu',
      'pypi',
      'qt',
      'savannah',
      'sourceforge',
      'tdf',
      'termux',
      'xfce',
      'xiph',
      'xorg',
    ];
    for (const group of expectedGroups) {
      expect(DEFAULT_MIRRORS[group]?.length).toBeGreaterThan(0);
      for (const base of DEFAULT_MIRRORS[group]) {
        expect(base.startsWith('https://')).toBe(true);
      }
    }
  });

  test('resolves mirror:// URLs in order', () => {
    const urls = resolveMirrorUrls('mirror://gnu/hello/hello-2.12.tar.gz');
    expect(urls).toEqual([
      'https://mirrors.kernel.org/gnu/hello/hello-2.12.tar.gz',
      'https://ftpmirror.gnu.org/gnu/hello/hello-2.12.tar.gz',
      'https://ftp.gnu.org/gnu/hello/hello-2.12.tar.gz',
    ]);
  });

  test('rejects invalid mirror:// URLs', () => {
    expect(() => resolveMirrorUrls('mirror://unknown_group/a.tar.gz')).toThrow(/Unknown mirror/);
    expect(() => resolveMirrorUrls('mirror://bad!name/a.tar.gz')).toThrow(/Invalid mirror name/);
    expect(() => resolveMirrorUrls('mirror://gnu/../secret')).toThrow(/Invalid mirror path/);
    expect(() => resolveMirrorUrls('mirror://gnu')).toThrow(/Invalid mirror URL/);
  });

  test('rewrites https:// URLs at path boundary and keeps unrelated URLs intact', () => {
    const termuxUrls = resolveMirrorUrls(
      'https://packages-cf.termux.dev/apt/termux-main/pool/main/f/foo/foo.deb',
    );
    expect(termuxUrls.length).toBeGreaterThanOrEqual(4);
    expect(termuxUrls[0]).toBe(
      'https://packages-cf.termux.dev/apt/termux-main/pool/main/f/foo/foo.deb',
    );
    expect(termuxUrls[1]).toBe(
      'https://packages.termux.dev/apt/termux-main/pool/main/f/foo/foo.deb',
    );

    const unrelated = 'https://example.com/archive.tar.gz';
    expect(resolveMirrorUrls(unrelated)).toEqual([unrelated]);

    const boundaryTrap = 'https://download.kde.org.evil.example/foo.tar.xz';
    expect(resolveMirrorUrls(boundaryTrap)).toEqual([boundaryTrap]);
  });

  test('applies partial REPOEXE_MIRRORS_JSON overlay while still matching upstream base', () => {
    process.env.REPOEXE_MIRRORS_JSON = JSON.stringify({
      gnu: ['https://mirror.local.example/gnu'],
    });
    const urls = resolveMirrorUrls('https://ftp.gnu.org/gnu/grep/grep-3.11.tar.xz');
    expect(urls).toEqual([
      'https://mirror.local.example/gnu/grep/grep-3.11.tar.xz',
      'https://ftp.gnu.org/gnu/grep/grep-3.11.tar.xz',
    ]);
    expect(getTermuxMirrorBaseUrls()[0]).toBe('https://packages-cf.termux.dev/apt');
  });

  test('expands explicit fallbacks and deduplicates', () => {
    const urls = resolveMirrorUrls('https://example.com/primary.tar.gz', {
      fallbacks: ['https://example.com/primary.tar.gz', 'mirror://xfce/src/panel.tar.bz2'],
    });
    expect(urls).toEqual([
      'https://example.com/primary.tar.gz',
      'https://archive.xfce.org/src/panel.tar.bz2',
      'https://mirror.netcologne.de/xfce/src/panel.tar.bz2',
    ]);
  });

  test('generates git insteadOf args from REPOEXE_GIT_MIRRORS_JSON', () => {
    process.env.REPOEXE_GIT_MIRRORS_JSON = JSON.stringify({
      'https://github.com/': 'https://git-mirror.example/github/',
      'http://insecure.example/': 'https://ignored.example/',
    });
    expect(getGitMirrorConfigArgs()).toEqual([
      '-c',
      'url.https://git-mirror.example/github/.insteadOf=https://github.com/',
    ]);
  });
});
