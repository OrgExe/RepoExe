import { existsSync } from 'node:fs';

export interface ReleaseAssetInfo {
  id: number;
  name: string;
  size: number;
  state?: string;
}

export interface ReleaseInfo {
  id: number;
  tag_name: string;
  upload_url: string;
  assets: ReleaseAssetInfo[];
}

export interface UploadFileEntry {
  name: string;
  path: string;
  /**
   * When true and the live asset already exists, upload to `<name>.tmp` then swap via DELETE +
   * PATCH.
   */
  atomic: boolean;
}

export interface PublishAssetsResult {
  uploaded: number;
  direct: number;
  swapped: number;
  cleanedTmp: number;
}

export interface ReleaseApiClient {
  getRelease(tag: string): Promise<ReleaseInfo | null>;
  uploadAsset(uploadUrl: string, name: string, filePath: string): Promise<ReleaseAssetInfo>;
  deleteAsset(assetId: number): Promise<void>;
  renameAsset(assetId: number, newName: string): Promise<ReleaseAssetInfo>;
}

export interface RetryOptions {
  attempts?: number;
  baseDelayMs?: number;
  sleep?: (ms: number) => Promise<void>;
}

export const TEMP_ASSET_SUFFIX = '.tmp';

export function isTransientGitHubError(message: string): boolean {
  return /\b(429|500|502|503|504)\b|econnreset|etimedout|socket hang up|fetch failed|secondary rate limit/i.test(
    message,
  );
}

const defaultSleep = (ms: number): Promise<void> =>
  new Promise((resolve) => setTimeout(resolve, ms));

export async function withRetry<T>(fn: () => Promise<T>, options: RetryOptions = {}): Promise<T> {
  const attempts = Math.max(1, options.attempts ?? 3);
  const baseDelayMs = options.baseDelayMs ?? 500;
  const sleep = options.sleep ?? defaultSleep;

  let lastError: unknown;
  for (let attempt = 1; attempt <= attempts; attempt++) {
    try {
      return await fn();
    } catch (err) {
      lastError = err;
      const msg = err instanceof Error ? err.message : String(err);
      if (attempt >= attempts || !isTransientGitHubError(msg)) {
        throw err;
      }
      await sleep(baseDelayMs * 2 ** (attempt - 1));
    }
  }
  throw lastError;
}

function stripUploadUrlTemplate(uploadUrl: string): string {
  return uploadUrl.replace(/\{[^}]*\}$/, '');
}

async function resolveGitHubRepo(explicitRepo?: string): Promise<string> {
  const envRepo = (explicitRepo || process.env.GITHUB_REPOSITORY || '').trim();
  if (envRepo) {
    return envRepo;
  }
  const proc = Bun.spawn(
    ['gh', 'repo', 'view', '--json', 'nameWithOwner', '--jq', '.nameWithOwner'],
    {
      stdout: 'pipe',
      stderr: 'pipe',
    },
  );
  const [stdout, stderr, status] = await Promise.all([
    new Response(proc.stdout).text(),
    new Response(proc.stderr).text(),
    proc.exited,
  ]);
  const repo = stdout.trim();
  if (status !== 0 || !repo) {
    throw new Error(`Failed to resolve GitHub repository: ${stderr.trim() || stdout.trim()}`);
  }
  return repo;
}

async function resolveGitHubToken(): Promise<string> {
  const envToken = (process.env.GH_TOKEN || process.env.GITHUB_TOKEN || '').trim();
  if (envToken) {
    return envToken;
  }
  const proc = Bun.spawn(['gh', 'auth', 'token'], { stdout: 'pipe', stderr: 'pipe' });
  const [stdout, stderr, status] = await Promise.all([
    new Response(proc.stdout).text(),
    new Response(proc.stderr).text(),
    proc.exited,
  ]);
  const token = stdout.trim();
  if (status !== 0 || !token) {
    throw new Error(`Failed to resolve GitHub auth token: ${stderr.trim() || stdout.trim()}`);
  }
  return token;
}

/**
 * Creates a cached GitHub REST API client for reading, uploading, deleting, and renaming release
 * assets.
 */
export function createGhReleaseApiClient(options?: {
  repo?: string;
  token?: string;
  retry?: RetryOptions;
}): ReleaseApiClient {
  let repoPromise: Promise<string> | null = null;
  let tokenPromise: Promise<string> | null = null;
  const retry = options?.retry;

  const getRepo = (): Promise<string> => {
    if (!repoPromise) {
      repoPromise = options?.repo ? Promise.resolve(options.repo) : resolveGitHubRepo();
    }
    return repoPromise;
  };

  const getToken = (): Promise<string> => {
    if (!tokenPromise) {
      tokenPromise = options?.token ? Promise.resolve(options.token) : resolveGitHubToken();
    }
    return tokenPromise;
  };

  const authHeaders = async (extra?: Record<string, string>): Promise<Record<string, string>> => ({
    Authorization: `Bearer ${await getToken()}`,
    Accept: 'application/vnd.github+json',
    'X-GitHub-Api-Version': '2022-11-28',
    ...extra,
  });

  return {
    async getRelease(tag: string): Promise<ReleaseInfo | null> {
      const repo = await getRepo();
      const url = `https://api.github.com/repos/${repo}/releases/tags/${encodeURIComponent(tag)}`;
      return withRetry(async () => {
        const res = await fetch(url, { headers: await authHeaders() });
        if (res.status === 404) {
          return null;
        }
        if (!res.ok) {
          const body = await res.text().catch(() => '');
          throw new Error(`HTTP ${res.status} fetching release '${tag}': ${body.slice(0, 300)}`);
        }
        const data = (await res.json()) as {
          id: number;
          tag_name: string;
          upload_url: string;
          assets?: ReleaseAssetInfo[];
        };
        return {
          id: data.id,
          tag_name: data.tag_name,
          upload_url: data.upload_url,
          assets: Array.isArray(data.assets) ? data.assets : [],
        };
      }, retry);
    },

    async uploadAsset(
      uploadUrl: string,
      name: string,
      filePath: string,
    ): Promise<ReleaseAssetInfo> {
      if (!existsSync(filePath)) {
        throw new Error(`Asset file not found: ${filePath}`);
      }
      const base = stripUploadUrlTemplate(uploadUrl);
      const url = `${base}?name=${encodeURIComponent(name)}`;
      const file = Bun.file(filePath);
      const res = await fetch(url, {
        method: 'POST',
        headers: await authHeaders({
          'Content-Type': 'application/octet-stream',
          'Content-Length': String(file.size),
        }),
        body: file,
      });
      if (!res.ok) {
        const body = await res.text().catch(() => '');
        throw new Error(`HTTP ${res.status} uploading asset '${name}': ${body.slice(0, 300)}`);
      }
      return (await res.json()) as ReleaseAssetInfo;
    },

    async deleteAsset(assetId: number): Promise<void> {
      const repo = await getRepo();
      const url = `https://api.github.com/repos/${repo}/releases/assets/${assetId}`;
      return withRetry(async () => {
        const res = await fetch(url, {
          method: 'DELETE',
          headers: await authHeaders(),
        });
        if (res.status === 404) {
          return;
        }
        if (!res.ok) {
          const body = await res.text().catch(() => '');
          throw new Error(`HTTP ${res.status} deleting asset ${assetId}: ${body.slice(0, 300)}`);
        }
      }, retry);
    },

    async renameAsset(assetId: number, newName: string): Promise<ReleaseAssetInfo> {
      const repo = await getRepo();
      const url = `https://api.github.com/repos/${repo}/releases/assets/${assetId}`;
      return withRetry(async () => {
        const res = await fetch(url, {
          method: 'PATCH',
          headers: await authHeaders({ 'Content-Type': 'application/json' }),
          body: JSON.stringify({ name: newName }),
        });
        if (!res.ok) {
          const body = await res.text().catch(() => '');
          throw new Error(
            `HTTP ${res.status} renaming asset ${assetId} to '${newName}': ${body.slice(0, 300)}`,
          );
        }
        return (await res.json()) as ReleaseAssetInfo;
      }, retry);
    },
  };
}

function isAlreadyExistsError(message: string): boolean {
  return /\b422\b|already_exists/i.test(message);
}

/**
 * Uploads a release asset and reconciles any `starter` reservation (or conflicting `.tmp` asset)
 * left behind by an uncertain upload failure (e.g. HTTP 502) before retrying POST.
 */
async function uploadAssetWithReconcile(
  client: ReleaseApiClient,
  tag: string,
  uploadUrl: string,
  name: string,
  filePath: string,
  options?: { isTempName?: boolean; retry?: RetryOptions },
): Promise<ReleaseAssetInfo> {
  const attempts = Math.max(1, options?.retry?.attempts ?? 3);
  const baseDelayMs = options?.retry?.baseDelayMs ?? 500;
  const sleep = options?.retry?.sleep ?? defaultSleep;

  let uncertainAttempt = false;
  let lastError: unknown;

  for (let attempt = 1; attempt <= attempts; attempt++) {
    try {
      return await client.uploadAsset(uploadUrl, name, filePath);
    } catch (err) {
      lastError = err;
      const msg = err instanceof Error ? err.message : String(err);
      const transient = isTransientGitHubError(msg);
      const alreadyExists = isAlreadyExistsError(msg);
      if (attempt >= attempts || (!transient && !(uncertainAttempt && alreadyExists))) {
        throw err;
      }
      if (transient) {
        uncertainAttempt = true;
      }
      // Reconcile any failed `starter` reservation (or conflicting `.tmp` copy) before retrying POST.
      try {
        const refreshed = await client.getRelease(tag);
        if (refreshed) {
          for (const asset of refreshed.assets) {
            if (asset.name !== name) {
              continue;
            }
            if (asset.state === 'starter' || options?.isTempName) {
              await client.deleteAsset(asset.id);
            }
          }
        }
      } catch {}
      await sleep(baseDelayMs * 2 ** (attempt - 1));
    }
  }
  throw lastError;
}

/**
 * Publishes files to a GitHub Release using single-slot `.tmp` staging for existing atomic files.
 *
 * - Upload failures during staging clean up newly uploaded `.tmp` assets and leave live assets
 *   intact.
 * - Files without an existing live asset or marked `atomic: false` upload directly to their final
 *   name.
 * - Failed `starter` upload reservations for requested final or `.tmp` names are removed before
 *   uploading.
 * - Stale `.tmp` orphans are deleted up front when the live asset exists; when the live asset is
 *   absent, deletion is deferred until after the direct upload to the final name succeeds.
 */
export async function publishReleaseAssetsAtomic(
  client: ReleaseApiClient,
  release: ReleaseInfo,
  files: UploadFileEntry[],
  options?: { tempSuffix?: string; retry?: RetryOptions },
): Promise<PublishAssetsResult> {
  const tempSuffix = options?.tempSuffix ?? TEMP_ASSET_SUFFIX;
  const requestedNames = new Set(files.map((f) => f.name));
  const requestedTempNames = new Set(
    files.filter((f) => f.atomic).map((f) => `${f.name}${tempSuffix}`),
  );
  const activeAssets = new Map<string, ReleaseAssetInfo>();
  const staleTmpAssets: ReleaseAssetInfo[] = [];
  const staleReservations: ReleaseAssetInfo[] = [];

  for (const asset of release.assets) {
    if (!asset.name) {
      continue;
    }
    if (asset.state && asset.state !== 'uploaded') {
      if (
        asset.state === 'starter' &&
        (requestedNames.has(asset.name) ||
          requestedTempNames.has(asset.name) ||
          asset.name.endsWith(tempSuffix))
      ) {
        staleReservations.push(asset);
      }
      continue;
    }
    if (asset.name.endsWith(tempSuffix)) {
      staleTmpAssets.push(asset);
      continue;
    }
    activeAssets.set(asset.name, asset);
  }

  let cleanedTmp = 0;
  for (const reservation of staleReservations) {
    await client.deleteAsset(reservation.id);
    cleanedTmp++;
  }

  const directEntries: Array<{ entry: UploadFileEntry; existing?: ReleaseAssetInfo }> = [];
  const stagedEntries: Array<{ entry: UploadFileEntry; existing: ReleaseAssetInfo }> = [];
  const directMissingLiveNames = new Set<string>();

  for (const entry of files) {
    const existing = activeAssets.get(entry.name);
    if (entry.atomic && existing) {
      stagedEntries.push({ entry, existing });
    } else {
      directEntries.push({ entry, existing });
      if (!existing) {
        directMissingLiveNames.add(entry.name);
      }
    }
  }

  const deferredTmpByFinalName = new Map<string, ReleaseAssetInfo[]>();
  for (const stale of staleTmpAssets) {
    const finalName = stale.name.slice(0, -tempSuffix.length);
    if (directMissingLiveNames.has(finalName)) {
      const list = deferredTmpByFinalName.get(finalName) ?? [];
      list.push(stale);
      deferredTmpByFinalName.set(finalName, list);
    } else {
      await client.deleteAsset(stale.id);
      cleanedTmp++;
    }
  }

  const uploadedStaged: Array<{
    entry: UploadFileEntry;
    tempAsset: ReleaseAssetInfo;
    existing: ReleaseAssetInfo;
  }> = [];

  // Phase 1: stage replacement metadata under `<name>.tmp`.
  // Any error here cleans up temp uploads and leaves every live metadata asset untouched.
  try {
    for (const { entry, existing } of stagedEntries) {
      const tempName = `${entry.name}${tempSuffix}`;
      const tempAsset = await uploadAssetWithReconcile(
        client,
        release.tag_name,
        release.upload_url,
        tempName,
        entry.path,
        { isTempName: true, retry: options?.retry },
      );
      uploadedStaged.push({ entry, tempAsset, existing });
    }
  } catch (err) {
    for (const staged of uploadedStaged) {
      try {
        await client.deleteAsset(staged.tempAsset.id);
        cleanedTmp++;
      } catch {}
    }
    throw err;
  }

  // Phase 2: upload direct files (new files or versioned package archives).
  let directCount = 0;
  for (const { entry, existing } of directEntries) {
    if (existing) {
      await client.deleteAsset(existing.id);
    }
    const uploaded = await uploadAssetWithReconcile(
      client,
      release.tag_name,
      release.upload_url,
      entry.name,
      entry.path,
      { isTempName: false, retry: options?.retry },
    );
    if (uploaded.name !== entry.name) {
      throw new Error(
        `Uploaded asset name mismatch for '${release.tag_name}': expected '${entry.name}', got '${uploaded.name}'`,
      );
    }
    const deferred = deferredTmpByFinalName.get(entry.name);
    if (deferred) {
      for (const orphan of deferred) {
        await client.deleteAsset(orphan.id);
        cleanedTmp++;
      }
    }
    directCount++;
  }

  // Phase 3: swap staged metadata files via DELETE + PATCH.
  let swappedCount = 0;
  for (const { entry, tempAsset, existing } of uploadedStaged) {
    await client.deleteAsset(existing.id);
    const renamed = await client.renameAsset(tempAsset.id, entry.name);
    if (renamed.name !== entry.name) {
      throw new Error(
        `Renamed asset name mismatch for '${release.tag_name}': expected '${entry.name}', got '${renamed.name}'`,
      );
    }
    swappedCount++;
  }

  return {
    uploaded: directCount + swappedCount,
    direct: directCount,
    swapped: swappedCount,
    cleanedTmp,
  };
}
