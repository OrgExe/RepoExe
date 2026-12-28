import { describe, expect, test } from 'bun:test';
import { existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';

import {
  buildFallbackAssetUrl,
  buildFilterHash,
  escapeHtml,
  filterAndSortPackages,
  formatCompactNumber,
  formatDebianVersion,
  formatTagLabel,
  formatVersionDisplay,
  getPackageArches,
  getPackageAverageSize,
  getPackageInterface,
  isSafeHttpUrl,
  type PackageItem,
  parseFilterHash,
  parsePackageHash,
} from '../site/app.ts';
import { buildSiteFrontend } from '../utils/site_builder.ts';

describe('site frontend helpers', () => {
  test('escapeHtml escapes special HTML characters', () => {
    expect(escapeHtml(`<script>"a'&</script>`)).toBe(
      '&lt;script&gt;&quot;a&#39;&amp;&lt;/script&gt;',
    );
  });

  test('isSafeHttpUrl allows http/https and rejects javascript/data', () => {
    expect(isSafeHttpUrl('https://github.com/OrgExe/RepoExe')).toBe(true);
    expect(isSafeHttpUrl('http://example.com')).toBe(true);
    expect(isSafeHttpUrl('javascript:alert(1)')).toBe(false);
    expect(isSafeHttpUrl('data:text/html,<script>')).toBe(false);
    expect(isSafeHttpUrl('')).toBe(false);
  });

  test('formatDebianVersion and formatVersionDisplay include epoch and revision', () => {
    expect(formatDebianVersion({ version: '1.2.3' })).toBe('1.2.3');
    expect(formatDebianVersion({ version: '1.2.3', revision: 2 })).toBe('1.2.3-2');
    expect(formatDebianVersion({ version: '1.2.3', revision: 2, epoch: 1 })).toBe('1:1.2.3-2');
    expect(formatVersionDisplay({ version: '1.2.3', revision: 2, epoch: 1 })).toBe('v1:1.2.3-2');
    expect(formatVersionDisplay({ version: '' })).toBe('');
  });

  test('buildFallbackAssetUrl encodes package name and uses debian filename version', () => {
    expect(
      buildFallbackAssetUrl({ name: 'g++', version: '1.0', revision: 1, epoch: 2 }, 'aarch64'),
    ).toBe(
      'https://github.com/OrgExe/RepoExe/releases/download/g%2B%2B/g%2B%2B_2_1.0-1_aarch64.deb',
    );
  });

  test('parsePackageHash handles valid and malformed hashes safely', () => {
    expect(parsePackageHash('#/pkg/ripgrep')).toBe('ripgrep');
    expect(parsePackageHash('#/pkg/g%2B%2B')).toBe('g++');
    expect(parsePackageHash('#/pkg/%E0%A4%A')).toBeNull();
    expect(parsePackageHash('#/other')).toBeNull();
  });

  test('getPackageInterface normalizes component fallback', () => {
    expect(getPackageInterface({ interface: 'GUI', component: 'main' })).toBe('gui');
    expect(getPackageInterface({ component: 'gui' })).toBe('gui');
    expect(getPackageInterface({ component: 'main' })).toBe('cli');
  });

  test('filterAndSortPackages filters by search/interface/section and sorts', () => {
    const items: PackageItem[] = [
      {
        name: 'zebra',
        version: '1.0',
        description: 'Fast tool',
        arch: 'aarch64',
        license: 'MIT',
        homepage: 'https://example.com',
        maintainer: '@SjnExe',
        component: 'main',
        section: 'utils',
        total_downloads: 5,
      },
      {
        name: 'alpha',
        version: '2.0',
        description: 'GUI app',
        arch: 'aarch64',
        license: 'GPL-3.0',
        homepage: 'https://example.com',
        maintainer: '@SjnExe',
        component: 'gui',
        interface: 'gui',
        section: 'x11',
        total_downloads: 42,
      },
    ];

    expect(filterAndSortPackages(items, { sort: 'name' }).map((p) => p.name)).toEqual([
      'alpha',
      'zebra',
    ]);
    expect(filterAndSortPackages(items, { sort: 'downloads' }).map((p) => p.name)).toEqual([
      'alpha',
      'zebra',
    ]);
    expect(filterAndSortPackages(items, { iface: 'cli' }).map((p) => p.name)).toEqual(['zebra']);
    expect(filterAndSortPackages(items, { section: 'x11' }).map((p) => p.name)).toEqual(['alpha']);
    expect(filterAndSortPackages(items, { search: 'fast' }).map((p) => p.name)).toEqual(['zebra']);
  });

  test('filterAndSortPackages supports tui, arch, tag, name-desc, size, and search ranking', () => {
    const items: PackageItem[] = [
      {
        name: 'my-chess',
        version: '1.0',
        description: 'Chess wrapper',
        arch: 'aarch64',
        arches: ['aarch64', 'arm'],
        license: 'MIT',
        homepage: 'https://example.com',
        maintainer: '@SjnExe',
        interface: 'cli',
        tags: ['game::board:chess'],
        assets: [
          {
            name: 'my-chess_1.0_aarch64.deb',
            arch: 'aarch64',
            size: 5000,
            download_url: 'https://example.com/a.deb',
          },
          {
            name: 'my-chess_1.0_arm.deb',
            arch: 'arm',
            size: 4800,
            download_url: 'https://example.com/a-arm.deb',
          },
        ],
      },
      {
        name: 'chess',
        version: '2.0',
        description: 'Terminal chess',
        arch: 'x86_64',
        arches: ['x86_64'],
        license: 'GPL-3.0',
        homepage: 'https://example.com',
        maintainer: '@SjnExe',
        interface: 'tui',
        tags: ['game::board:chess', 'uitoolkit::ncurses'],
        assets: [
          {
            name: 'chess_2.0_x86_64.deb',
            arch: 'x86_64',
            size: 1200,
            download_url: 'https://example.com/b.deb',
          },
        ],
      },
      {
        name: 'arch-all-tool',
        version: '1.0',
        description: 'Universal script',
        arch: 'all',
        arches: ['all'],
        license: 'MIT',
        homepage: 'https://example.com',
        maintainer: '@SjnExe',
        interface: 'cli',
        tags: ['uitoolkit::sdl'],
      },
    ];

    expect(filterAndSortPackages(items, { iface: 'tui' }).map((p) => p.name)).toEqual(['chess']);
    expect(filterAndSortPackages(items, { arch: 'arm' }).map((p) => p.name)).toEqual([
      'arch-all-tool',
      'my-chess',
    ]);
    expect(filterAndSortPackages(items, { tag: 'uitoolkit::ncurses' }).map((p) => p.name)).toEqual([
      'chess',
    ]);
    expect(
      filterAndSortPackages(items, { tag: 'game::board:chess,uitoolkit::ncurses' }).map(
        (p) => p.name,
      ),
    ).toEqual(['chess']);
    expect(
      filterAndSortPackages(items, { tag: 'game::board:chess,uitoolkit::sdl' }).map((p) => p.name),
    ).toEqual([]);
    expect(formatCompactNumber(0)).toBe('0');
    expect(formatCompactNumber(999)).toBe('999');
    expect(formatCompactNumber(1000)).toBe('1K');
    expect(formatCompactNumber(6599)).toBe('6.6K');
    expect(formatCompactNumber(125400)).toBe('125K');
    expect(formatCompactNumber(1_500_000)).toBe('1.5M');
    expect(
      filterAndSortPackages(items, { sort: 'name', sortDir: 'desc' }).map((p) => p.name),
    ).toEqual(['my-chess', 'chess', 'arch-all-tool']);
    expect(
      filterAndSortPackages(items, { sort: 'size', sortDir: 'asc' }).map((p) => p.name),
    ).toEqual(['chess', 'my-chess', 'arch-all-tool']);
    expect(
      filterAndSortPackages(items, { sort: 'size', sortDir: 'desc' }).map((p) => p.name),
    ).toEqual(['my-chess', 'chess', 'arch-all-tool']);
    // Average size: 1 arch returns exact size; 3 arches returns sum / 3
    expect(getPackageAverageSize(items[1])).toBe(1200);
    expect(
      getPackageAverageSize({
        assets: [
          { name: 'a.deb', arch: 'aarch64', size: 100, download_url: 'https://example.com/a.deb' },
          { name: 'b.deb', arch: 'arm', size: 200, download_url: 'https://example.com/b.deb' },
          { name: 'c.deb', arch: 'x86_64', size: 300, download_url: 'https://example.com/c.deb' },
        ],
      }),
    ).toBe(200);
    expect(getPackageAverageSize({ assets: [] })).toBeNull();
    // Two unsized packages tie-break alphabetically (not NaN) in both directions
    const unsized: PackageItem[] = [
      { ...items[2], name: 'z-unsized' },
      { ...items[2], name: 'a-unsized' },
    ];
    expect(
      filterAndSortPackages(unsized, { sort: 'size', sortDir: 'asc' }).map((p) => p.name),
    ).toEqual(['a-unsized', 'z-unsized']);
    expect(
      filterAndSortPackages(unsized, { sort: 'size', sortDir: 'desc' }).map((p) => p.name),
    ).toEqual(['a-unsized', 'z-unsized']);
    expect(filterAndSortPackages(items, { search: 'chess' }).map((p) => p.name)).toEqual([
      'chess',
      'my-chess',
    ]);
  });

  test('formatTagLabel, getPackageArches, parseFilterHash, and buildFilterHash', () => {
    expect(formatTagLabel('game::board:chess')).toBe('Board: Chess');
    expect(formatTagLabel('uitoolkit::sdl')).toBe('SDL');
    expect(formatTagLabel('uitoolkit::ncurses')).toBe('ncurses');

    expect(
      getPackageArches({
        arch: 'aarch64, arm',
        assets: [
          { name: 'a.deb', arch: 'aarch64', download_url: 'https://example.com/a.deb' },
          { name: 'b.deb', arch: 'x86_64', download_url: 'https://example.com/b.deb' },
        ],
      }),
    ).toEqual(['aarch64', 'x86_64']);

    const hash = buildFilterHash({
      search: 'chess',
      iface: 'tui',
      arch: 'aarch64',
      section: 'games',
      tag: 'game::board:chess',
      sort: 'downloads',
      sortDir: 'desc',
      view: 'list',
    });
    expect(parseFilterHash(hash)).toEqual({
      search: 'chess',
      iface: 'tui',
      arch: 'aarch64',
      section: 'games',
      tag: 'game::board:chess',
      sort: 'downloads',
      sortDir: 'desc',
      view: 'list',
    });
    expect(parseFilterHash('#/?sort=name-desc')).toEqual({
      sort: 'name',
      sortDir: 'desc',
    });
    expect(
      buildFilterHash({
        search: '',
        iface: 'all',
        arch: 'all',
        section: 'all',
        tag: 'all',
        sort: 'name',
        sortDir: 'asc',
        view: 'grid',
      }),
    ).toBe('');
  });
});

describe('buildSiteFrontend', () => {
  test('bundles app.ts to app.js and excludes raw app.ts from output', async () => {
    const outDir = mkdtempSync(join(tmpdir(), 'repoexe-site-test-'));
    try {
      await buildSiteFrontend(resolve('.'), outDir);
      expect(existsSync(join(outDir, 'index.html'))).toBe(true);
      expect(existsSync(join(outDir, 'style.css'))).toBe(true);
      expect(existsSync(join(outDir, 'app.js'))).toBe(true);
      expect(existsSync(join(outDir, 'install'))).toBe(true);
      expect(existsSync(join(outDir, '.nojekyll'))).toBe(true);
      expect(existsSync(join(outDir, 'app.ts'))).toBe(false);
      const html = readFileSync(join(outDir, 'index.html'), 'utf-8');
      expect(html).toMatch(/href="style\.css\?v=[0-9a-f]{8}"/);
      expect(html).toMatch(/src="app\.js\?v=[0-9a-f]{8}"/);
    } finally {
      rmSync(outDir, { recursive: true, force: true });
    }
  });
});
