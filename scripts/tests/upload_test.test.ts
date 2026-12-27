import { describe, expect, test } from 'bun:test';

import {
  checkLocalFileConflicts,
  checkPlatformIndependentConsistency,
  checkPreflightTargets,
  checkPublishedCollisionsAndVersions,
  type LocalDebRecord,
  parseControlRelations,
  type PublishedState,
  type RecipeVersionTarget,
  validateLocalDebControlAndPaths,
} from '../cli/verify_upload.ts';

function makeLocalDeb(overrides: {
  filename: string;
  control: string;
  paths: string[];
  archGroup?: string;
  path?: string;
}): LocalDebRecord {
  const rel = parseControlRelations(overrides.control);
  return {
    path: overrides.path || `/tmp/artifacts/${overrides.filename}`,
    filename: overrides.filename,
    control: overrides.control,
    rel,
    paths: overrides.paths,
    archGroup: overrides.archGroup || 'default',
  };
}

describe('upload_test preflight', (): void => {
  const published: PublishedState = {
    packages: [
      {
        pkg: 'foo',
        version: '1.2.3-1',
        arch: 'aarch64',
        filename: 'foo_1.2.3-1_aarch64.deb',
        suite: 'apt-main',
        rel: parseControlRelations('Package: foo\nVersion: 1.2.3-1\nArchitecture: aarch64'),
      },
      {
        pkg: 'foo-dev',
        version: '1.2.3-1',
        arch: 'aarch64',
        filename: 'foo-dev_1.2.3-1_aarch64.deb',
        suite: 'apt-main',
        rel: parseControlRelations('Package: foo-dev\nVersion: 1.2.3-1\nArchitecture: aarch64'),
      },
    ],
    fileIndex: {},
  };

  test('passes when version is bumped for parent and subpackages', (): void => {
    const targets: RecipeVersionTarget[] = [
      {
        parentPkg: 'foo',
        pkg: 'foo',
        version: '1.2.4',
        revision: 0,
        epoch: 0,
        debVersion: '1.2.4',
        filenameVersion: '1.2.4',
      },
      {
        parentPkg: 'foo',
        pkg: 'foo-dev',
        version: '1.2.4',
        revision: 0,
        epoch: 0,
        debVersion: '1.2.4',
        filenameVersion: '1.2.4',
      },
    ];
    expect(checkPreflightTargets(targets, published)).toEqual([]);
  });

  test('fails on duplicate version for parent or subpackage', (): void => {
    const targets: RecipeVersionTarget[] = [
      {
        parentPkg: 'foo',
        pkg: 'foo-dev',
        version: '1.2.3',
        revision: 1,
        epoch: 0,
        debVersion: '1.2.3-1',
        filenameVersion: '1.2.3-1',
      },
    ];
    const errors = checkPreflightTargets(targets, published);
    expect(errors.length).toBe(1);
    expect(errors[0]).toContain('already exists');
    expect(errors[0]).toContain('foo-dev');
  });

  test('fails on downgrade without epoch bump', (): void => {
    const targets: RecipeVersionTarget[] = [
      {
        parentPkg: 'foo',
        pkg: 'foo',
        version: '1.2.2',
        revision: 0,
        epoch: 0,
        debVersion: '1.2.2',
        filenameVersion: '1.2.2',
      },
    ];
    const errors = checkPreflightTargets(targets, published);
    expect(errors.length).toBe(1);
    expect(errors[0]).toContain('older than published');
  });
});

describe('upload_test control and path validation', (): void => {
  test('accepts valid control and clean paths', (): void => {
    const deb = makeLocalDeb({
      filename: 'bar_1_2.0-1_aarch64.deb',
      control: 'Package: bar\nVersion: 1:2.0-1\nArchitecture: aarch64\nDepends: libc',
      paths: ['data/data/com.termux/files/usr/bin/bar'],
    });
    expect(validateLocalDebControlAndPaths(deb)).toEqual([]);
  });

  test('rejects mismatched filename, arch qualifier, and root metadata leaks', (): void => {
    const deb = makeLocalDeb({
      filename: 'bar_2.0_aarch64.deb',
      control: 'Package: bar\nVersion: 2.0-1\nArchitecture: aarch64\nDepends: foo [aarch64]\n',
      paths: ['recipe.ts', 'pkg.yml', '__init__.py'],
    });
    const errors = validateLocalDebControlAndPaths(deb);
    expect(errors.some((e) => e.includes('filename does not match'))).toBeTrue();
    expect(errors.some((e) => e.includes('architecture qualifier'))).toBeTrue();
    expect(errors.some((e) => e.includes("'recipe.ts'"))).toBeTrue();
    expect(errors.some((e) => e.includes("'pkg.yml'"))).toBeTrue();
    expect(errors.some((e) => e.includes("'__init__.py'"))).toBeTrue();
  });
});

describe('upload_test file conflict detection', (): void => {
  test('detects local-to-local file conflicts on overlapping arches', (): void => {
    const a = makeLocalDeb({
      filename: 'alpha_1.0_aarch64.deb',
      control: 'Package: alpha\nVersion: 1.0\nArchitecture: aarch64',
      paths: ['usr/bin/shared'],
    });
    const b = makeLocalDeb({
      filename: 'beta_1.0_all.deb',
      control: 'Package: beta\nVersion: 1.0\nArchitecture: all',
      paths: ['usr/bin/shared'],
    });
    const errors = checkLocalFileConflicts([a, b]);
    expect(errors.length).toBe(1);
    expect(errors[0]).toContain('Local conflict');
  });

  test('allows local-to-local overlap when Replaces/Conflicts/Breaks matches version', (): void => {
    const a = makeLocalDeb({
      filename: 'alpha_1.0_aarch64.deb',
      control: 'Package: alpha\nVersion: 1.0\nArchitecture: aarch64',
      paths: ['usr/bin/shared'],
    });
    const b = makeLocalDeb({
      filename: 'beta_2.0_aarch64.deb',
      control: 'Package: beta\nVersion: 2.0\nArchitecture: aarch64\nReplaces: alpha (<< 1.5)',
      paths: ['usr/bin/shared'],
    });
    expect(checkLocalFileConflicts([a, b])).toEqual([]);
  });

  test('detects published file conflict, duplicate filename, and version downgrade', (): void => {
    const published: PublishedState = {
      packages: [
        {
          pkg: 'existing',
          version: '2.0',
          arch: 'aarch64',
          filename: 'existing_2.0_aarch64.deb',
          suite: 'apt-main',
          rel: parseControlRelations('Package: existing\nVersion: 2.0\nArchitecture: aarch64'),
        },
        {
          pkg: 'other',
          version: '1.0',
          arch: 'aarch64',
          filename: 'other_1.0_aarch64.deb',
          suite: 'apt-main',
          rel: parseControlRelations('Package: other\nVersion: 1.0\nArchitecture: aarch64'),
        },
      ],
      fileIndex: {
        'other_1.0_aarch64.deb': {
          sha256: 'abc',
          arch: 'aarch64',
          paths: ['usr/bin/clash'],
        },
      },
    };

    const dup = makeLocalDeb({
      filename: 'existing_2.0_aarch64.deb',
      control: 'Package: existing\nVersion: 2.0\nArchitecture: aarch64',
      paths: ['usr/bin/existing'],
    });
    const older = makeLocalDeb({
      filename: 'existing_1.9_aarch64.deb',
      control: 'Package: existing\nVersion: 1.9\nArchitecture: aarch64',
      paths: ['usr/bin/existing'],
    });
    const clash = makeLocalDeb({
      filename: 'newpkg_1.0_aarch64.deb',
      control: 'Package: newpkg\nVersion: 1.0\nArchitecture: aarch64',
      paths: ['usr/bin/clash'],
    });

    const errors = checkPublishedCollisionsAndVersions([dup, older, clash], published);
    expect(errors.some((e) => e.includes('already exists in published'))).toBeTrue();
    expect(errors.some((e) => e.includes('older than published'))).toBeTrue();
    expect(errors.some((e) => e.includes('Published conflict'))).toBeTrue();
  });
});

describe('upload_test platform-independent consistency', (): void => {
  test('passes when _all.deb fingerprints match across arches', (): void => {
    const a = makeLocalDeb({
      filename: 'data_1.0_all.deb',
      control: 'Package: data\nVersion: 1.0\nArchitecture: all',
      paths: ['usr/share/data.txt'],
      archGroup: 'aarch64',
      path: '/tmp/a/data_1.0_all.deb',
    });
    const b = makeLocalDeb({
      filename: 'data_1.0_all.deb',
      control: 'Package: data\nVersion: 1.0\nArchitecture: all',
      paths: ['usr/share/data.txt'],
      archGroup: 'x86_64',
      path: '/tmp/b/data_1.0_all.deb',
    });
    expect(checkPlatformIndependentConsistency([a, b], () => 'same-fingerprint')).toEqual([]);
  });

  test('fails when _all.deb fingerprints differ across arches', (): void => {
    const a = makeLocalDeb({
      filename: 'data_1.0_all.deb',
      control: 'Package: data\nVersion: 1.0\nArchitecture: all',
      paths: ['usr/share/data.txt'],
      archGroup: 'aarch64',
      path: '/tmp/a/data_1.0_all.deb',
    });
    const b = makeLocalDeb({
      filename: 'data_1.0_all.deb',
      control: 'Package: data\nVersion: 1.0\nArchitecture: all',
      paths: ['usr/share/data.txt'],
      archGroup: 'x86_64',
      path: '/tmp/b/data_1.0_all.deb',
    });
    const errors = checkPlatformIndependentConsistency([a, b], (p) =>
      p.includes('/a/') ? 'fp-a' : 'fp-b',
    );
    expect(errors.length).toBe(1);
    expect(errors[0]).toContain("differs between 'aarch64' and 'x86_64'");
  });
});
