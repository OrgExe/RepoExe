import { describe, expect, test } from 'bun:test';

import {
  findPacmanRepoDrift,
  findRepoDrift,
  formatCombinedDriftMarkdown,
  formatDriftMarkdown,
  getExpectedArchitectures,
  parsePackagesIndex,
  parsePackagesIndexByArch,
  parsePacmanDbArchiveByArch,
  parsePacmanDesc,
  parseReleaseComponents,
  resolveAptBaseUrl,
} from '../cli/repo_sync_check.ts';

describe('repo_sync_check', () => {
  test('parsePackagesIndex parses stanzas and retains highest version per package', () => {
    const raw = [
      'Package: foo',
      'Version: 1.0.0',
      'Architecture: aarch64',
      '',
      'Package: foo',
      'Version: 1.0.1-1',
      'Architecture: aarch64',
      '',
      'Package: bar',
      'Version: 2.0~rc1',
      'Architecture: all',
      '',
    ].join('\n');

    const map = parsePackagesIndex(raw);
    expect(map.get('foo')).toBe('1.0.1-1');
    expect(map.get('bar')).toBe('2.0~rc1');
  });

  test('getExpectedArchitectures expands all and normalizes arch aliases', () => {
    expect(getExpectedArchitectures({ arch: 'all' })).toEqual(['aarch64', 'arm', 'i686', 'x86_64']);
    expect(getExpectedArchitectures({ arches: ['arm64', 'amd64'] })).toEqual(['aarch64', 'x86_64']);
  });

  test('findRepoDrift flags missing and outdated packages without false positives', () => {
    const recipes = [
      { name: 'synced', version: '1.2.3', revision: 1, arches: ['aarch64', 'x86_64'] },
      { name: 'outdated', version: '2.18', revision: 0, arches: ['aarch64'] },
      { name: 'missing', version: '0.5.0', revision: 0, arches: ['arm', 'i686'] },
    ];
    const published = {
      aarch64: new Map([
        ['synced', '1.2.3-1'],
        ['outdated', '2.9-1'],
      ]),
      arm: new Map<string, string>(),
      x86_64: new Map([['synced', '1.2.3-2']]),
      i686: new Map([['missing', '0.5.0']]),
    };

    const drift = findRepoDrift(recipes, published);
    expect(drift).toEqual([
      {
        name: 'missing',
        arch: 'arm',
        expectedVersion: '0.5.0',
        publishedVersion: null,
        status: 'missing',
      },
      {
        name: 'outdated',
        arch: 'aarch64',
        expectedVersion: '2.18',
        publishedVersion: '2.9-1',
        status: 'outdated',
      },
    ]);

    const md = formatDriftMarkdown(drift);
    expect(md).toContain('`missing`');
    expect(md).toContain('arm: _missing_');
    expect(md).toContain('`outdated`');
    expect(md).toContain('aarch64: `2.9-1`');
  });

  test('parseReleaseComponents extracts published components from Release', () => {
    const release = `Origin: RepoExe
Suite: stable
Architectures: aarch64 arm i686 x86_64
Components: gui main
`;
    expect(parseReleaseComponents(release)).toEqual(['gui', 'main']);
    expect(parseReleaseComponents('Origin: RepoExe\n')).toEqual([]);
  });

  test('parsePackagesIndexByArch groups stanzas by architecture and expands all', () => {
    const raw = [
      'Package: foo',
      'Version: 1.0.0',
      'Architecture: aarch64',
      '',
      'Package: foo',
      'Version: 1.0.1-1',
      'Architecture: arm',
      '',
      'Package: shared',
      'Version: 2.0-1',
      'Architecture: all',
      '',
    ].join('\n');

    const byArch = parsePackagesIndexByArch(raw);
    expect(byArch.aarch64.get('foo')).toBe('1.0.0');
    expect(byArch.arm.get('foo')).toBe('1.0.1-1');
    expect(byArch.x86_64.get('foo')).toBeUndefined();
    expect(byArch.aarch64.get('shared')).toBe('2.0-1');
    expect(byArch.x86_64.get('shared')).toBe('2.0-1');
  });

  test('resolveAptBaseUrl derives GitHub Releases URL from owner/repo', () => {
    const prev = process.env.REPOEXE_APT_URL;
    delete process.env.REPOEXE_APT_URL;
    try {
      expect(resolveAptBaseUrl('OrgExe/RepoExe')).toBe(
        'https://github.com/OrgExe/RepoExe/releases/download',
      );
    } finally {
      if (prev !== undefined) {
        process.env.REPOEXE_APT_URL = prev;
      } else {
        delete process.env.REPOEXE_APT_URL;
      }
    }
  });

  test('parsePacmanDesc and parsePacmanDbArchiveByArch extract desc entries by arch', () => {
    const desc = ['%NAME%', 'repoexe', '', '%VERSION%', '1.0.0-8', '', '%ARCH%', 'any', ''].join(
      '\n',
    );
    expect(parsePacmanDesc(desc)).toEqual({
      name: 'repoexe',
      version: '1.0.0-8',
      arch: 'any',
    });

    const data = new TextEncoder().encode(desc);
    const padSize = Math.ceil(data.length / 512) * 512;
    const tar = new Uint8Array(512 + padSize + 1024);
    const nameBytes = new TextEncoder().encode('repoexe-1.0.0-8/desc');
    tar.set(nameBytes, 0);
    const sizeOctal = data.length.toString(8).padStart(11, '0') + '\0';
    tar.set(new TextEncoder().encode(sizeOctal), 124);
    tar.set(data, 512);

    const gz = Bun.gzipSync(tar);
    const byArch = parsePacmanDbArchiveByArch(gz);
    expect(byArch.aarch64.get('repoexe')).toBe('1.0.0-8');
    expect(byArch.arm.get('repoexe')).toBe('1.0.0-8');
    expect(byArch.i686.get('repoexe')).toBe('1.0.0-8');
    expect(byArch.x86_64.get('repoexe')).toBe('1.0.0-8');
  });

  test('findPacmanRepoDrift compares formatted Pacman versions and formats combined markdown', () => {
    const recipes = [
      { name: 'repoexe', version: '1.0.0', revision: 7, arch: 'all', formats: ['apt'] },
      { name: 'tool', version: '2.0.0', revision: 0, arches: ['aarch64'], formats: ['apt'] },
    ];
    const published = {
      aarch64: new Map([['repoexe', '1.0.0-8']]),
      arm: new Map([['repoexe', '1.0.0-8']]),
      i686: new Map([['repoexe', '1.0.0-8']]),
      x86_64: new Map([['repoexe', '1.0.0-8']]),
    };

    const pacDrift = findPacmanRepoDrift(recipes, published);
    expect(pacDrift).toEqual([
      {
        name: 'tool',
        arch: 'aarch64',
        expectedVersion: '2.0.0-1',
        publishedVersion: null,
        status: 'missing',
      },
    ]);
    const combined = formatCombinedDriftMarkdown([], pacDrift, recipes);
    expect(combined).toContain('| Package | APT | Pacman |');
    expect(combined).toContain('| `tool` | ✅ | ❌ `2.0.0-1` |');
    expect(combined).toContain('APT: 0 · Pacman: 1 package(s) out of sync');

    // Partial missing arch on a multi-arch package still lists only the missing arch
    const multiRecipes = [
      { name: 'multi', version: '1.0.0', revision: 0, arches: ['aarch64', 'x86_64'] },
    ];
    const partialDrift = [
      {
        name: 'multi',
        arch: 'x86_64',
        expectedVersion: '1.0.0-1',
        publishedVersion: null,
        status: 'missing' as const,
      },
    ];
    const partialMd = formatCombinedDriftMarkdown([], partialDrift, multiRecipes);
    expect(partialMd).toContain('| `multi` | ✅ | ❌ x86_64 |');
  });
});
