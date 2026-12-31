import { describe, expect, it } from 'bun:test';

import {
  isTransientGitHubError,
  publishReleaseAssetsAtomic,
  type ReleaseApiClient,
  type ReleaseAssetInfo,
  type ReleaseInfo,
  withRetry,
} from '../core/release_upload.ts';

function createMockClient(overrides?: Partial<ReleaseApiClient>): {
  client: ReleaseApiClient;
  ops: string[];
} {
  const ops: string[] = [];
  let nextId = 1000;

  const client: ReleaseApiClient = {
    getRelease(_tag: string): Promise<ReleaseInfo | null> {
      ops.push('getRelease');
      return Promise.resolve(null);
    },
    uploadAsset(_uploadUrl: string, name: string, _filePath: string): Promise<ReleaseAssetInfo> {
      ops.push(`upload:${name}`);
      return Promise.resolve({ id: nextId++, name, size: 42, state: 'uploaded' });
    },
    deleteAsset(assetId: number): Promise<void> {
      ops.push(`delete:${assetId}`);
      return Promise.resolve();
    },
    renameAsset(assetId: number, newName: string): Promise<ReleaseAssetInfo> {
      ops.push(`rename:${assetId}->${newName}`);
      return Promise.resolve({ id: assetId, name: newName, size: 42, state: 'uploaded' });
    },
    ...overrides,
  };

  return { client, ops };
}

function makeRelease(assets: ReleaseAssetInfo[] = []): ReleaseInfo {
  return {
    id: 1,
    tag_name: 'pacman-main-x86_64',
    upload_url: 'https://uploads.github.com/repos/OrgExe/RepoExe/releases/1/assets{?name,label}',
    assets,
  };
}

describe('release_upload', () => {
  it('stages existing atomic assets under .tmp, then deletes old and renames temp', async () => {
    const { client, ops } = createMockClient();
    const release = makeRelease([
      { id: 10, name: 'pacman-main.db', size: 100, state: 'uploaded' },
      { id: 11, name: 'pacman-main.db.sig', size: 50, state: 'uploaded' },
    ]);

    const result = await publishReleaseAssetsAtomic(client, release, [
      { name: 'pacman-main.db', path: '/fake/pacman-main.db', atomic: true },
      { name: 'pacman-main.db.sig', path: '/fake/pacman-main.db.sig', atomic: true },
    ]);

    expect(result).toEqual({ uploaded: 2, direct: 0, swapped: 2, cleanedTmp: 0 });
    expect(ops).toEqual([
      'upload:pacman-main.db.tmp',
      'upload:pacman-main.db.sig.tmp',
      'delete:10',
      'rename:1000->pacman-main.db',
      'delete:11',
      'rename:1001->pacman-main.db.sig',
    ]);
  });

  it('cleans up uploaded .tmp assets and leaves live assets untouched if staging fails', async () => {
    let callCount = 0;
    const { client, ops } = createMockClient({
      uploadAsset(_url, name, _path) {
        callCount++;
        ops.push(`upload:${name}`);
        if (callCount === 2) {
          return Promise.reject(new Error('HTTP 500 uploading asset'));
        }
        return Promise.resolve({ id: 500, name, size: 42, state: 'uploaded' });
      },
    });
    const release = makeRelease([
      { id: 10, name: 'pacman-main.db', size: 100, state: 'uploaded' },
      { id: 11, name: 'pacman-main.db.sig', size: 50, state: 'uploaded' },
    ]);

    await expect(
      publishReleaseAssetsAtomic(
        client,
        release,
        [
          { name: 'pacman-main.db', path: '/fake/pacman-main.db', atomic: true },
          { name: 'pacman-main.db.sig', path: '/fake/pacman-main.db.sig', atomic: true },
        ],
        { retry: { attempts: 1, baseDelayMs: 0, sleep: () => Promise.resolve() } },
      ),
    ).rejects.toThrow('HTTP 500');

    expect(ops).toEqual([
      'upload:pacman-main.db.tmp',
      'upload:pacman-main.db.sig.tmp',
      'delete:500',
    ]);
  });

  it('uploads directly without .tmp when live asset does not exist yet or is non-atomic', async () => {
    const { client, ops } = createMockClient();
    const release = makeRelease([]);

    const result = await publishReleaseAssetsAtomic(client, release, [
      { name: 'pacman-main.db', path: '/fake/pacman-main.db', atomic: true },
      { name: 'foo-1.0-1-x86_64.pkg.tar.zst', path: '/fake/foo.pkg.tar.zst', atomic: false },
    ]);

    expect(result).toEqual({ uploaded: 2, direct: 2, swapped: 0, cleanedTmp: 0 });
    expect(ops).toEqual(['upload:pacman-main.db', 'upload:foo-1.0-1-x86_64.pkg.tar.zst']);
  });

  it('uploads direct files before swapping staged metadata', async () => {
    const { client, ops } = createMockClient();
    const release = makeRelease([{ id: 10, name: 'pacman-main.db', size: 100, state: 'uploaded' }]);

    const result = await publishReleaseAssetsAtomic(client, release, [
      { name: 'pacman-main.db', path: '/fake/pacman-main.db', atomic: true },
      { name: 'bar-2.0-1-x86_64.pkg.tar.zst', path: '/fake/bar.pkg.tar.zst', atomic: false },
    ]);

    expect(result).toEqual({ uploaded: 2, direct: 1, swapped: 1, cleanedTmp: 0 });
    expect(ops).toEqual([
      'upload:pacman-main.db.tmp',
      'upload:bar-2.0-1-x86_64.pkg.tar.zst',
      'delete:10',
      'rename:1000->pacman-main.db',
    ]);
  });

  it('deletes stale .tmp assets only when present on the release', async () => {
    const { client, ops } = createMockClient();
    const release = makeRelease([
      { id: 99, name: 'pacman-main.db.tmp', size: 10, state: 'uploaded' },
      { id: 10, name: 'pacman-main.db', size: 100, state: 'uploaded' },
    ]);

    const result = await publishReleaseAssetsAtomic(client, release, [
      { name: 'pacman-main.db', path: '/fake/pacman-main.db', atomic: true },
    ]);

    expect(result).toEqual({ uploaded: 1, direct: 0, swapped: 1, cleanedTmp: 1 });
    expect(ops).toEqual([
      'delete:99',
      'upload:pacman-main.db.tmp',
      'delete:10',
      'rename:1000->pacman-main.db',
    ]);
  });

  it('removes starter reservations before uploading and reconciles after transient 502', async () => {
    let attempts = 0;
    const { client, ops } = createMockClient({
      getRelease(_tag: string): Promise<ReleaseInfo | null> {
        ops.push('getRelease');
        return Promise.resolve(
          makeRelease([
            { id: 77, name: 'pacman-main.db.tmp', size: 0, state: 'starter' },
            { id: 10, name: 'pacman-main.db', size: 100, state: 'uploaded' },
          ]),
        );
      },
      uploadAsset(_url: string, name: string, _path: string): Promise<ReleaseAssetInfo> {
        attempts++;
        ops.push(`upload:${name}`);
        if (attempts === 1) {
          return Promise.reject(new Error('HTTP 502 Bad Gateway'));
        }
        return Promise.resolve({ id: 1000, name, size: 42, state: 'uploaded' });
      },
    });
    const release = makeRelease([
      { id: 66, name: 'pacman-main.db.tmp', size: 0, state: 'starter' },
      { id: 10, name: 'pacman-main.db', size: 100, state: 'uploaded' },
    ]);

    const result = await publishReleaseAssetsAtomic(
      client,
      release,
      [{ name: 'pacman-main.db', path: '/fake/pacman-main.db', atomic: true }],
      { retry: { attempts: 2, baseDelayMs: 0, sleep: () => Promise.resolve() } },
    );

    expect(result).toEqual({ uploaded: 1, direct: 0, swapped: 1, cleanedTmp: 1 });
    expect(ops).toEqual([
      'delete:66',
      'upload:pacman-main.db.tmp',
      'getRelease',
      'delete:77',
      'upload:pacman-main.db.tmp',
      'delete:10',
      'rename:1000->pacman-main.db',
    ]);
  });

  it('defers deleting orphan .tmp until direct upload succeeds when live asset is absent', async () => {
    const { client, ops } = createMockClient();
    const release = makeRelease([
      { id: 99, name: 'pacman-main.db.tmp', size: 10, state: 'uploaded' },
    ]);

    const result = await publishReleaseAssetsAtomic(client, release, [
      { name: 'pacman-main.db', path: '/fake/pacman-main.db', atomic: true },
    ]);

    expect(result).toEqual({ uploaded: 1, direct: 1, swapped: 0, cleanedTmp: 1 });
    expect(ops).toEqual(['upload:pacman-main.db', 'delete:99']);
  });

  it('retries transient GitHub errors with backoff and stops on non-transient errors', async () => {
    expect(isTransientGitHubError('HTTP 500 Internal Server Error')).toBe(true);
    expect(isTransientGitHubError('HTTP 429 Too Many Requests')).toBe(true);
    expect(isTransientGitHubError('ECONNRESET')).toBe(true);
    expect(isTransientGitHubError('HTTP 404 Not Found')).toBe(false);

    const delays: number[] = [];
    let tries = 0;
    const val = await withRetry(
      () => {
        tries++;
        if (tries < 3) {
          return Promise.reject(new Error('HTTP 502 Bad Gateway'));
        }
        return Promise.resolve('ok');
      },
      {
        attempts: 3,
        baseDelayMs: 10,
        sleep: (ms) => {
          delays.push(ms);
          return Promise.resolve();
        },
      },
    );
    expect(val).toBe('ok');
    expect(tries).toBe(3);
    expect(delays).toEqual([10, 20]);

    let fatalTries = 0;
    await expect(
      withRetry(
        () => {
          fatalTries++;
          return Promise.reject(new Error('HTTP 422 Unprocessable Entity'));
        },
        {
          attempts: 3,
          baseDelayMs: 10,
          sleep: () => Promise.resolve(),
        },
      ),
    ).rejects.toThrow('HTTP 422');
    expect(fatalTries).toBe(1);
  });
});
