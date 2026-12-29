import { describe, expect, it } from 'bun:test';
import { createHash } from 'node:crypto';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import {
  findShardArtifact,
  hasPassingUploadCheck,
  isSensitivePath,
  selectLatestSuccessfulBuildRun,
  selectSameRepoMergedPr,
  verifyExtractedShard,
} from '../cli/reuse_pr_artifacts';

describe('isSensitivePath', () => {
  it('flags workflow, builder, compat, and docker files', () => {
    expect(isSensitivePath('.github/workflows/build.yml')).toBe(true);
    expect(isSensitivePath('scripts/builders/debian.ts')).toBe(true);
    expect(isSensitivePath('scripts/compat/bionic_compat.c')).toBe(true);
    expect(isSensitivePath('scripts/docker/Dockerfile.builder')).toBe(true);
    expect(isSensitivePath('docker-bake.hcl')).toBe(true);
  });

  it('allows normal package recipe and patch paths', () => {
    expect(isSensitivePath('pkg/2048-qt/recipe.ts')).toBe(false);
    expect(isSensitivePath('pkg/foo/fix.patch')).toBe(false);
    expect(isSensitivePath('README.md')).toBe(false);
  });
});

describe('selectSameRepoMergedPr', () => {
  it('selects latest merged same-repo PR targeting main', () => {
    const selected = selectSameRepoMergedPr(
      [
        {
          number: 1,
          state: 'closed',
          merged_at: '2026-12-28T01:00:00Z',
          base: { ref: 'main' },
          head: { sha: 'aaa', repo: { full_name: 'fork/RepoExe' } },
        },
        {
          number: 2,
          state: 'closed',
          merged_at: '2026-12-28T02:00:00Z',
          base: { ref: 'main' },
          head: { sha: 'bbb', repo: { full_name: 'OrgExe/RepoExe' } },
        },
        {
          number: 3,
          state: 'closed',
          merged_at: '2026-12-28T03:00:00Z',
          base: { ref: 'main' },
          head: { sha: 'ccc', repo: { full_name: 'orgexe/repoexe' } },
        },
      ],
      'OrgExe/RepoExe',
    );
    expect(selected?.number).toBe(3);
  });

  it('rejects fork PRs and unmerged PRs', () => {
    expect(
      selectSameRepoMergedPr(
        [
          {
            number: 10,
            state: 'closed',
            merged_at: '2026-12-28T01:00:00Z',
            base: { ref: 'main' },
            head: { sha: 'aaa', repo: { full_name: 'someone/RepoExe' } },
          },
          {
            number: 11,
            state: 'open',
            merged_at: null,
            base: { ref: 'main' },
            head: { sha: 'bbb', repo: { full_name: 'OrgExe/RepoExe' } },
          },
        ],
        'OrgExe/RepoExe',
      ),
    ).toBeNull();
  });
});

describe('selectLatestSuccessfulBuildRun', () => {
  it('picks newest successful pull_request Build run for head SHA', () => {
    const run = selectLatestSuccessfulBuildRun(
      [
        {
          id: 101,
          name: 'Build',
          event: 'pull_request',
          status: 'completed',
          conclusion: 'success',
          head_sha: 'deadbeef',
          created_at: '2026-12-28T01:00:00Z',
        },
        {
          id: 102,
          name: 'Build',
          event: 'pull_request',
          status: 'completed',
          conclusion: 'failure',
          head_sha: 'deadbeef',
          created_at: '2026-12-28T02:00:00Z',
        },
        {
          id: 103,
          name: 'Build',
          event: 'pull_request',
          status: 'completed',
          conclusion: 'success',
          head_sha: 'deadbeef',
          created_at: '2026-12-28T03:00:00Z',
        },
      ],
      'deadbeef',
    );
    expect(run?.id).toBe(103);
  });
});

describe('hasPassingUploadCheck', () => {
  it('requires Upload Check to complete with success', () => {
    expect(
      hasPassingUploadCheck([{ name: 'Upload Check', status: 'completed', conclusion: 'success' }]),
    ).toBe(true);
    expect(
      hasPassingUploadCheck([{ name: 'Upload Check', status: 'completed', conclusion: 'skipped' }]),
    ).toBe(false);
    expect(
      hasPassingUploadCheck([{ name: 'Matrix', status: 'completed', conclusion: 'success' }]),
    ).toBe(false);
  });
});

describe('findShardArtifact', () => {
  it('ignores expired artifacts and prefers exact runner label match', () => {
    const art = findShardArtifact(
      [
        {
          id: 1,
          name: 'package-artifact-foo-aarch64-x86_64',
          expired: true,
          archive_download_url: 'https://example.invalid/1',
        },
        {
          id: 2,
          name: 'package-artifact-foo-aarch64-arm64',
          expired: false,
          archive_download_url: 'https://example.invalid/2',
        },
      ],
      { package: 'foo', arch: 'aarch64' },
    );
    expect(art?.id).toBe(2);
  });
});

describe('verifyExtractedShard', () => {
  it('passes when metadata and archive_digest match', () => {
    const dir = mkdtempSync(join(tmpdir(), 'reuse-test-'));
    try {
      const debContent = Buffer.from('fake-deb-content');
      const digest = createHash('sha256').update(debContent).digest('hex');
      const debName = 'foo_1.0.0_aarch64.deb';
      const metaName = 'foo_aarch64_metadata.json';
      writeFileSync(join(dir, debName), debContent);
      writeFileSync(
        join(dir, metaName),
        JSON.stringify({
          name: 'foo',
          version: '1.0.0',
          revision: 1,
          arch: 'aarch64',
          state_hash: 'hash123',
          archive_digest: digest,
        }),
      );
      const res = verifyExtractedShard(dir, [
        { name: 'foo', version: '1.0.0', revision: 1, arch: 'aarch64', state_hash: 'hash123' },
      ]);
      expect(res.ok).toBe(true);
      expect(res.filesToCopy.sort()).toEqual([debName, metaName].sort());
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  it('rejects mismatched state_hash or archive_digest', () => {
    const dir = mkdtempSync(join(tmpdir(), 'reuse-test-'));
    try {
      writeFileSync(join(dir, 'foo_1.0.0_aarch64.deb'), Buffer.from('tampered'));
      writeFileSync(
        join(dir, 'foo_aarch64_metadata.json'),
        JSON.stringify({
          name: 'foo',
          version: '1.0.0',
          revision: 1,
          arch: 'aarch64',
          state_hash: 'hash123',
          archive_digest: 'deadbeef',
        }),
      );
      expect(
        verifyExtractedShard(dir, [
          { name: 'foo', version: '1.0.0', revision: 1, arch: 'aarch64', state_hash: 'wrong' },
        ]).ok,
      ).toBe(false);
      expect(
        verifyExtractedShard(dir, [
          { name: 'foo', version: '1.0.0', revision: 1, arch: 'aarch64', state_hash: 'hash123' },
        ]).ok,
      ).toBe(false);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  it('includes non-empty .pkg.tar.zst archives and rejects empty ones', () => {
    const dir = mkdtempSync(join(tmpdir(), 'reuse-test-'));
    try {
      const debContent = Buffer.from('fake-deb-content');
      const digest = createHash('sha256').update(debContent).digest('hex');
      const debName = 'foo_1.0.0_all.deb';
      const pkgName = 'foo-1.0.0-1-any.pkg.tar.zst';
      const metaName = 'foo_aarch64_metadata.json';
      writeFileSync(join(dir, debName), debContent);
      writeFileSync(join(dir, pkgName), Buffer.from('fake-pacman-content'));
      writeFileSync(
        join(dir, metaName),
        JSON.stringify({
          name: 'foo',
          version: '1.0.0',
          revision: 0,
          arch: 'aarch64',
          state_hash: 'hash123',
          archive_digest: digest,
        }),
      );
      const res = verifyExtractedShard(dir, [
        { name: 'foo', version: '1.0.0', revision: 0, arch: 'aarch64', state_hash: 'hash123' },
      ]);
      expect(res.ok).toBe(true);
      expect(res.filesToCopy.sort()).toEqual([debName, metaName, pkgName].sort());

      writeFileSync(join(dir, pkgName), Buffer.alloc(0));
      const emptyRes = verifyExtractedShard(dir, [
        { name: 'foo', version: '1.0.0', revision: 0, arch: 'aarch64', state_hash: 'hash123' },
      ]);
      expect(emptyRes.ok).toBe(false);
      expect(emptyRes.reason).toContain('empty .pkg.tar.zst');
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });
});
