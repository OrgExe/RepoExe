import { createHash } from 'node:crypto';
import {
  cpSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  statSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { computeStateHash, parseRecipe, resolveRecipeFile } from '../core/parser.ts';

export interface MatrixShard {
  name: string;
  package: string;
  packages: string;
  arch: string;
  heavy?: boolean;
  cache?: boolean;
  build_system?: string;
  zram?: number;
  swap?: number;
  free_space?: boolean;
  tmpfs?: number;
  force?: boolean;
  is_indep?: boolean;
  runner?: string;
  runner_label?: string;
}

export interface ShardMatrixOutput {
  prereq_matrix: MatrixShard[];
  matrix: MatrixShard[];
  skip_build: boolean;
  skip_upload_test: boolean;
  reused_count?: number;
}

export interface PullRequestSummary {
  number: number;
  state: string;
  merged_at: string | null;
  base: { ref: string };
  head: {
    sha: string;
    repo: { full_name: string } | null;
  };
}

export interface WorkflowRunSummary {
  id: number;
  name: string;
  event: string;
  status: string;
  conclusion: string | null;
  head_sha: string;
  created_at: string;
}

export interface WorkflowJobSummary {
  name: string;
  status: string;
  conclusion: string | null;
}

export interface ArtifactSummary {
  id: number;
  name: string;
  expired: boolean;
  archive_download_url: string;
}

export interface ExpectedPackageMeta {
  name: string;
  version: string;
  revision: number;
  arch: string;
  state_hash: string;
}

export interface ArtifactMetadata {
  name?: string;
  version?: string;
  revision?: number;
  arch?: string;
  state_hash?: string;
  archive_digest?: string;
}

const SENSITIVE_PATH_PATTERNS = [
  /^\.github\/workflows\//,
  /^scripts\/builders\//,
  /^scripts\/compat\//,
  /^scripts\/docker\//,
  /^docker-bake\.hcl$/,
];

export function isSensitivePath(filePath: string): boolean {
  const normalized = filePath.replace(/\\/g, '/').replace(/^\.\//, '');
  return SENSITIVE_PATH_PATTERNS.some((pattern) => pattern.test(normalized));
}

export function selectSameRepoMergedPr(
  prs: PullRequestSummary[],
  repoFullName: string,
  targetBranch = 'main',
): PullRequestSummary | null {
  const expectedRepo = repoFullName.toLowerCase();
  const candidates = prs.filter(
    (pr) =>
      pr.merged_at !== null &&
      pr.base?.ref === targetBranch &&
      pr.head?.repo?.full_name?.toLowerCase() === expectedRepo,
  );
  if (candidates.length === 0) {
    return null;
  }
  candidates.sort((a, b) => Date.parse(b.merged_at || '') - Date.parse(a.merged_at || ''));
  return candidates[0];
}

export function selectLatestSuccessfulBuildRun(
  runs: WorkflowRunSummary[],
  headSha: string,
): WorkflowRunSummary | null {
  const matching = runs.filter(
    (run) =>
      run.name === 'Build' &&
      run.event === 'pull_request' &&
      run.status === 'completed' &&
      run.conclusion === 'success' &&
      run.head_sha === headSha,
  );
  if (matching.length === 0) {
    return null;
  }
  matching.sort((a, b) => Date.parse(b.created_at) - Date.parse(a.created_at));
  return matching[0];
}

export function hasPassingUploadCheck(jobs: WorkflowJobSummary[]): boolean {
  const uploadCheck = jobs.find((job) => job.name === 'Upload Check');
  if (!uploadCheck) {
    return false;
  }
  return uploadCheck.status === 'completed' && uploadCheck.conclusion === 'success';
}

export function findShardArtifact(
  artifacts: ArtifactSummary[],
  shard: Pick<MatrixShard, 'package' | 'arch' | 'runner_label'>,
): ArtifactSummary | null {
  const runnerLabel = shard.runner_label || 'x86_64';
  const exactName = `package-artifact-${shard.package}-${shard.arch}-${runnerLabel}`;
  const exact = artifacts.find((a) => !a.expired && a.name === exactName);
  if (exact) {
    return exact;
  }
  const prefix = `package-artifact-${shard.package}-${shard.arch}-`;
  return artifacts.find((a) => !a.expired && a.name.startsWith(prefix)) ?? null;
}

export function verifyExtractedShard(
  extractedDir: string,
  expectedPackages: ExpectedPackageMeta[],
): { ok: boolean; filesToCopy: string[]; reason?: string } {
  if (!existsSync(extractedDir)) {
    return { ok: false, filesToCopy: [], reason: 'extracted directory missing' };
  }

  const allFiles = readdirSync(extractedDir);
  const debFiles = allFiles.filter((f) => f.endsWith('.deb'));
  if (debFiles.length === 0) {
    return { ok: false, filesToCopy: [], reason: 'no .deb files found in artifact' };
  }

  const filesToCopy = new Set<string>();
  const matchedDebs = new Set<string>();

  for (const expected of expectedPackages) {
    const metaFile = `${expected.name}_${expected.arch}_metadata.json`;
    const metaPath = join(extractedDir, metaFile);
    if (!existsSync(metaPath)) {
      return { ok: false, filesToCopy: [], reason: `missing metadata ${metaFile}` };
    }

    let meta: ArtifactMetadata;
    try {
      meta = JSON.parse(readFileSync(metaPath, 'utf-8')) as ArtifactMetadata;
    } catch {
      return { ok: false, filesToCopy: [], reason: `invalid JSON in ${metaFile}` };
    }

    if (
      meta.name !== expected.name ||
      meta.version !== expected.version ||
      meta.revision !== expected.revision ||
      meta.arch !== expected.arch ||
      !expected.state_hash ||
      meta.state_hash !== expected.state_hash
    ) {
      return {
        ok: false,
        filesToCopy: [],
        reason: `metadata mismatch for ${expected.name} (${expected.arch})`,
      };
    }

    const pkgDebs = debFiles.filter((f) => f.startsWith(`${expected.name}_`));
    if (pkgDebs.length === 0) {
      return { ok: false, filesToCopy: [], reason: `missing .deb for ${expected.name}` };
    }

    if (meta.archive_digest) {
      const digestMatch = pkgDebs.find((debName) => {
        const debPath = join(extractedDir, debName);
        if (statSync(debPath).size === 0) {
          return false;
        }
        const sha = createHash('sha256').update(readFileSync(debPath)).digest('hex');
        return sha === meta.archive_digest;
      });
      if (!digestMatch) {
        return {
          ok: false,
          filesToCopy: [],
          reason: `archive_digest mismatch for ${expected.name}`,
        };
      }
      matchedDebs.add(digestMatch);
      filesToCopy.add(digestMatch);
    } else {
      for (const debName of pkgDebs) {
        const debPath = join(extractedDir, debName);
        if (statSync(debPath).size === 0) {
          return { ok: false, filesToCopy: [], reason: `empty .deb ${debName}` };
        }
        matchedDebs.add(debName);
        filesToCopy.add(debName);
      }
    }

    filesToCopy.add(metaFile);
  }

  // Include companion subpackage .deb files present in the validated artifact
  for (const debName of debFiles) {
    if (matchedDebs.has(debName)) {
      continue;
    }
    const debPath = join(extractedDir, debName);
    if (statSync(debPath).size === 0) {
      return { ok: false, filesToCopy: [], reason: `empty subpackage .deb ${debName}` };
    }
    filesToCopy.add(debName);
  }

  // Include Pacman .pkg.tar.zst archives present in the validated artifact
  const pacmanFiles = allFiles.filter((f) => f.endsWith('.pkg.tar.zst'));
  for (const pkgName of pacmanFiles) {
    const pkgPath = join(extractedDir, pkgName);
    if (statSync(pkgPath).size === 0) {
      return { ok: false, filesToCopy: [], reason: `empty .pkg.tar.zst ${pkgName}` };
    }
    filesToCopy.add(pkgName);
  }

  return { ok: true, filesToCopy: Array.from(filesToCopy) };
}

async function ghApiJson<T>(path: string, token: string): Promise<T> {
  const res = await fetch(`https://api.github.com${path}`, {
    headers: {
      Authorization: `Bearer ${token}`,
      Accept: 'application/vnd.github+json',
      'X-GitHub-Api-Version': '2022-11-28',
    },
  });
  if (!res.ok) {
    throw new Error(`GitHub API ${path} returned ${res.status}`);
  }
  return (await res.json()) as T;
}

async function downloadAndExtractArtifact(
  downloadUrl: string,
  token: string,
  destDir: string,
): Promise<boolean> {
  const res = await fetch(downloadUrl, {
    headers: {
      Authorization: `Bearer ${token}`,
      Accept: 'application/vnd.github+json',
      'X-GitHub-Api-Version': '2022-11-28',
    },
    redirect: 'follow',
  });
  if (!res.ok) {
    return false;
  }

  const zipPath = join(destDir, 'artifact.zip');
  const bytes = new Uint8Array(await res.arrayBuffer());
  writeFileSync(zipPath, bytes);

  const extractDir = join(destDir, 'extracted');
  mkdirSync(extractDir, { recursive: true });
  const proc = Bun.spawnSync(['unzip', '-q', '-o', zipPath, '-d', extractDir], {
    stdout: 'ignore',
    stderr: 'ignore',
  });
  return proc.exitCode === 0;
}

function buildExpectedMetaForShard(shard: MatrixShard, pkgsDir: string): ExpectedPackageMeta[] {
  const pkgs = shard.packages.split(/\s+/).filter(Boolean);
  const expected: ExpectedPackageMeta[] = [];
  for (const pkgName of pkgs) {
    const pkgDir = join(pkgsDir, pkgName);
    const recipePath = resolveRecipeFile(pkgDir);
    if (!recipePath) {
      continue;
    }
    const recipe = parseRecipe(recipePath);
    const isPkgAll =
      shard.is_indep ||
      recipe.arch === 'all' ||
      (Array.isArray(recipe.arches) && recipe.arches.length === 1 && recipe.arches[0] === 'all');
    const checkArch = isPkgAll ? 'all' : shard.arch;
    const stateHash = computeStateHash(isPkgAll ? recipe : { ...recipe, arch: shard.arch }, pkgDir);
    expected.push({
      name: recipe.name,
      version: recipe.version,
      revision: recipe.revision,
      arch: checkArch,
      state_hash: stateHash,
    });
  }
  return expected;
}

function parseArg(args: string[], flag: string): string | undefined {
  const idx = args.indexOf(flag);
  if (idx === -1 || idx + 1 >= args.length) {
    return undefined;
  }
  return args[idx + 1];
}

async function main(): Promise<void> {
  const args = process.argv.slice(2);
  const matrixJsonPath = parseArg(args, '--matrix-json');
  const outDir = parseArg(args, '--out-dir') || 'reused_artifacts';
  const outMatrixPath = parseArg(args, '--out-matrix');
  const commitSha = parseArg(args, '--commit') || process.env.GITHUB_SHA || '';
  const repo = parseArg(args, '--repo') || process.env.GITHUB_REPOSITORY || '';
  const token = process.env.GH_TOKEN || process.env.GITHUB_TOKEN || '';
  const pkgsDir = parseArg(args, '--pkgs-dir') || join(process.cwd(), 'pkg');

  if (!matrixJsonPath || !outMatrixPath) {
    console.error(
      'Usage: bun scripts/cli/reuse_pr_artifacts.ts --matrix-json <in> --out-matrix <out> [--out-dir <dir>]',
    );
    process.exit(1);
  }

  const input = JSON.parse(readFileSync(matrixJsonPath, 'utf-8')) as ShardMatrixOutput;
  const writeFallback = (reason: string): void => {
    console.error(`PR artifact reuse skipped: ${reason}`);
    writeFileSync(outMatrixPath, JSON.stringify({ ...input, reused_count: 0 }));
  };

  if (
    input.skip_build ||
    (input.matrix.length === 0 && input.prereq_matrix.length === 0) ||
    !commitSha ||
    !repo ||
    !token
  ) {
    writeFallback('no rebuildable matrix shards or missing GitHub context');
    return;
  }

  try {
    const prs = await ghApiJson<PullRequestSummary[]>(
      `/repos/${repo}/commits/${commitSha}/pulls`,
      token,
    );
    const pr = selectSameRepoMergedPr(prs, repo, 'main');
    if (!pr) {
      writeFallback('no same-repo merged PR found for commit');
      return;
    }

    const files = await ghApiJson<Array<{ filename: string }>>(
      `/repos/${repo}/pulls/${pr.number}/files?per_page=100`,
      token,
    );
    const sensitive = files.find((f) => isSensitivePath(f.filename));
    if (sensitive) {
      writeFallback(`PR #${pr.number} modified sensitive path ${sensitive.filename}`);
      return;
    }

    const runsRes = await ghApiJson<{ workflow_runs: WorkflowRunSummary[] }>(
      `/repos/${repo}/actions/runs?head_sha=${pr.head.sha}&event=pull_request&status=completed&per_page=20`,
      token,
    );
    const buildRun = selectLatestSuccessfulBuildRun(runsRes.workflow_runs || [], pr.head.sha);
    if (!buildRun) {
      writeFallback(`no successful Build workflow run found for PR #${pr.number} (${pr.head.sha})`);
      return;
    }

    const jobsRes = await ghApiJson<{ jobs: WorkflowJobSummary[] }>(
      `/repos/${repo}/actions/runs/${buildRun.id}/jobs?per_page=100`,
      token,
    );
    if (!hasPassingUploadCheck(jobsRes.jobs || [])) {
      writeFallback(`Upload Check did not pass in run ${buildRun.id}`);
      return;
    }

    const artifactsRes = await ghApiJson<{ artifacts: ArtifactSummary[] }>(
      `/repos/${repo}/actions/runs/${buildRun.id}/artifacts?per_page=100`,
      token,
    );
    const artifacts = artifactsRes.artifacts || [];

    const workDir = mkdtempSync(join(tmpdir(), 'repoexe-reuse-'));
    try {
      const remainingMatrix: MatrixShard[] = [];
      const reusedMatrixFiles: string[] = [];
      const stagedDirs = new Map<string, { dir: string; files: string[] }>();

      const tryReuseShard = async (shard: MatrixShard, idxKey: string): Promise<boolean> => {
        const artifact = findShardArtifact(artifacts, shard);
        if (!artifact) {
          return false;
        }
        let expected: ExpectedPackageMeta[];
        try {
          expected = buildExpectedMetaForShard(shard, pkgsDir);
        } catch (err) {
          console.error(`Skipping reuse for ${shard.name}: ${String(err)}`);
          return false;
        }
        const shardWorkDir = join(workDir, idxKey);
        mkdirSync(shardWorkDir, { recursive: true });
        const ok = await downloadAndExtractArtifact(
          artifact.archive_download_url,
          token,
          shardWorkDir,
        );
        if (!ok) {
          return false;
        }
        const extractedDir = join(shardWorkDir, 'extracted');
        const check = verifyExtractedShard(extractedDir, expected);
        if (!check.ok) {
          console.error(`Cannot reuse ${shard.name}: ${check.reason}`);
          return false;
        }
        stagedDirs.set(idxKey, { dir: extractedDir, files: check.filesToCopy });
        return true;
      };

      for (let i = 0; i < input.matrix.length; i++) {
        const shard = input.matrix[i];
        const key = `m-${i}`;
        const reused = await tryReuseShard(shard, key);
        if (reused) {
          reusedMatrixFiles.push(key);
        } else {
          remainingMatrix.push(shard);
        }
      }

      let remainingPrereqs = [...input.prereq_matrix];
      const reusedPrereqKeys: string[] = [];
      // Only reuse prereq shards if no downstream matrix shard still needs to rebuild,
      // so remaining builds always have freshly built prereqs in the current run.
      if (remainingMatrix.length === 0 && input.prereq_matrix.length > 0) {
        const nextPrereqs: MatrixShard[] = [];
        for (let i = 0; i < input.prereq_matrix.length; i++) {
          const shard = input.prereq_matrix[i];
          const key = `p-${i}`;
          const reused = await tryReuseShard(shard, key);
          if (reused) {
            reusedPrereqKeys.push(key);
          } else {
            nextPrereqs.push(shard);
          }
        }
        remainingPrereqs = nextPrereqs;
      }

      const reusedKeys = [...reusedMatrixFiles, ...reusedPrereqKeys];
      if (reusedKeys.length > 0) {
        mkdirSync(outDir, { recursive: true });
        for (const key of reusedKeys) {
          const entry = stagedDirs.get(key);
          if (!entry) {
            continue;
          }
          for (const file of entry.files) {
            cpSync(join(entry.dir, file), join(outDir, file));
          }
        }
      }

      console.error(
        `Reused ${reusedKeys.length} shard(s) from PR #${pr.number} run ${buildRun.id}; remaining prereqs=${remainingPrereqs.length}, matrix=${remainingMatrix.length}.`,
      );
      writeFileSync(
        outMatrixPath,
        JSON.stringify({
          prereq_matrix: remainingPrereqs,
          matrix: remainingMatrix,
          skip_build: input.skip_build,
          skip_upload_test: input.skip_upload_test,
          reused_count: reusedKeys.length,
        }),
      );
    } finally {
      rmSync(workDir, { recursive: true, force: true });
    }
  } catch (err) {
    writeFallback(err instanceof Error ? err.message : String(err));
  }
}

if (import.meta.main) {
  void main();
}
