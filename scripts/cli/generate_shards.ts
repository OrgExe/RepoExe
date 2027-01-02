import { spawnSync } from 'node:child_process';
import { existsSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

import { ARCH_MAP } from '../builders/debian.ts';
import { formatPacmanVersion, mapArchToPacman } from '../builders/pacman.ts';
import {
  extractAllPackageNames,
  normalizeArch,
  parseDependencyList,
} from '../core/dependencies.ts';
import { checkExistingReleaseHash, type ReleaseTagData } from '../core/fetcher.ts';
import { computeStateHash, parseRecipe, resolveRecipeFile } from '../core/parser.ts';
import { getSubpackageNames } from '../core/subpkg.ts';
import type { PackageRecipe } from '../core/types.ts';
import { formatDebianFilenameVersion } from '../core/version.ts';
import { DependencyGraph } from '../utils/dag.ts';

export function getGitDiffFiles(repoRoot: string): Set<string> {
  const baseRef = (process.env.GITHUB_BASE_REF || '').trim();
  const eventBefore = (process.env.GITHUB_EVENT_BEFORE || '').trim();

  let diffCmd: string[];
  if (baseRef) {
    diffCmd = ['diff', '--name-only', `origin/${baseRef}...HEAD`];
  } else if (eventBefore && eventBefore !== '0000000000000000000000000000000000000000') {
    const verifyBefore = spawnSync('git', ['rev-parse', '--verify', eventBefore], {
      cwd: repoRoot,
    });
    if (verifyBefore.status === 0) {
      diffCmd = ['diff', '--name-only', `${eventBefore}..HEAD`];
    } else {
      diffCmd = ['diff', '--name-only', 'HEAD~1', 'HEAD'];
    }
  } else {
    diffCmd = ['diff', '--name-only', 'HEAD~1', 'HEAD'];
  }

  let res = spawnSync('git', diffCmd, { cwd: repoRoot, encoding: 'utf-8' });
  if (res.status !== 0 || !res.stdout?.trim()) {
    res = spawnSync('git', ['diff', '--name-only', 'HEAD'], { cwd: repoRoot, encoding: 'utf-8' });
  }

  if (res.status === 0 && res.stdout?.trim()) {
    return new Set(
      res.stdout
        .split('\n')
        .map((f) => f.trim())
        .filter(Boolean),
    );
  }
  return new Set();
}

export function recipeMatchesFormat(recipe: PackageRecipe, targetFmt: string): boolean {
  const fmts = recipe.formats || ['apt'];
  if (fmts.includes(targetFmt)) {
    return true;
  }
  if (targetFmt === 'pacman' && process.env.REPOEXE_EMIT_PACMAN !== '0') {
    return true;
  }
  return false;
}

export function getChangedPackages(repoRoot: string, dag?: DependencyGraph): Set<string> {
  const files = getGitDiffFiles(repoRoot);
  const changed = new Set<string>();

  for (const f of files) {
    const parts = f.split('/');
    if (parts.length >= 2 && parts[0] === 'pkg') {
      changed.add(parts[1]);
    }
  }

  if (dag) {
    const builderFormatMap: Record<string, string> = {
      'debian.ts': 'apt',
      'pacman.ts': 'pacman',
    };

    for (const f of files) {
      const parts = f.split('/');
      if (parts.length >= 3 && parts[0] === 'scripts' && parts[1] === 'builders') {
        const targetFmt = builderFormatMap[parts[2]];
        if (targetFmt) {
          for (const [pkgName, recipe] of Object.entries(dag.recipes)) {
            if (recipeMatchesFormat(recipe, targetFmt)) {
              changed.add(pkgName);
            }
          }
        }
      }
    }

    // Include transitive downstream dependents so updating a dependency triggers rebuild & testing
    const directChanged = Array.from(changed);
    for (const p of directChanged) {
      for (const dep of dag.getDependents(p)) {
        changed.add(dep);
      }
    }
  }

  return changed;
}

export function parseTargetTokens(
  rawInput: string,
  dag: DependencyGraph,
  _pkgsDir?: string,
): string[] {
  const allPkgs = new Set(Object.keys(dag.recipes));
  const tokens = rawInput.trim().split(/\s+/).filter(Boolean);

  const selectedPkgs = new Set<string>();
  const excludedPkgs = new Set<string>();

  let hasPositiveSelection = false;

  for (let token of tokens) {
    const isExclude = token.startsWith('!');
    if (isExclude) {
      token = token.slice(1);
    }

    const [targetPart] = token.split('@');

    const matchedPkgs = new Set<string>();
    if (targetPart.startsWith('type:') || targetPart.startsWith('format:')) {
      const targetFmt = targetPart.split(':')[1];
      for (const [p, r] of Object.entries(dag.recipes)) {
        if (recipeMatchesFormat(r, targetFmt)) {
          matchedPkgs.add(p);
        }
      }
    } else if (targetPart === 'all') {
      for (const p of allPkgs) {
        matchedPkgs.add(p);
      }
    } else if (allPkgs.has(targetPart)) {
      matchedPkgs.add(targetPart);
    }

    if (isExclude) {
      for (const p of matchedPkgs) {
        excludedPkgs.add(p);
      }
    } else {
      hasPositiveSelection = true;
      for (const p of matchedPkgs) {
        selectedPkgs.add(p);
      }
    }
  }

  if (!hasPositiveSelection) {
    for (const p of allPkgs) {
      selectedPkgs.add(p);
    }
  }

  const finalRequested: string[] = [];
  for (const p of selectedPkgs) {
    if (!excludedPkgs.has(p)) {
      finalRequested.push(p);
    }
  }

  return finalRequested;
}

export interface MatrixShard {
  name: string;
  package: string;
  packages: string;
  arch: string;
  heavy: boolean;
  cache: boolean;
  build_system: string;
  zram: number;
  swap: number;
  free_space: boolean;
  tmpfs: number;
  force: boolean;
  is_indep?: boolean;
}

export async function buildMatrixLayer(
  pkgsList: string[],
  pkgsDir: string,
  dag: DependencyGraph,
  isExplicitTarget: boolean = false,
  maxConcurrency: number = 20,
  historicalDurations?: Map<string, Record<string, number>>,
): Promise<Array<MatrixShard>> {
  const forceRebuild =
    ['true', '1'].includes((process.env.FORCE_REBUILD || '').toLowerCase()) || isExplicitTarget;

  interface Candidate {
    pkg: string;
    targetArch: string;
    checkArch: string;
    isArchAll: boolean;
    heavy: boolean;
    cache: boolean;
    buildSystem: string;
    zram: number;
    swap: number;
    freeSpace: boolean;
    tmpfs: number;
    force: boolean;
    priority: number;
    estimatedDurationSec: number;
  }

  if (pkgsList.length === 0) {
    return [];
  }

  // Register any on-disk recipes present in pkgsList into dag so they receive dependency ordering
  for (const p of pkgsList) {
    if (!dag.recipes[p]) {
      const recipePath = resolveRecipeFile(join(pkgsDir, p));
      if (recipePath) {
        try {
          const r = parseRecipe(recipePath);
          dag.registerRecipe(r);
        } catch {
          // ignore unparseable recipes here; handled in loop below
        }
      }
    }
  }

  const registeredPkgs = pkgsList.filter((p) => Boolean(dag.recipes[p]));

  const observedSamples: number[] = [];
  if (historicalDurations) {
    for (const archMap of historicalDurations.values()) {
      for (const dur of Object.values(archMap)) {
        if (typeof dur === 'number' && Number.isFinite(dur) && dur > 0) {
          observedSamples.push(dur);
        }
      }
    }
  }
  observedSamples.sort((a, b) => a - b);
  const medianObservedSec =
    observedSamples.length > 0 ? observedSamples[Math.floor(observedSamples.length / 2)] : 60;
  const dynamicHeavyThresholdSec =
    observedSamples.length > 0 ? Math.max(1800, medianObservedSec * 3) : Infinity;

  const candidates: Candidate[] = [];
  const archOrderCache = new Map<string, Map<string, number>>();
  const getOrderForArch = (arch: string): Map<string, number> => {
    if (!archOrderCache.has(arch)) {
      const order = registeredPkgs.length > 0 ? dag.resolveBuildOrder(registeredPkgs, arch) : [];
      const m = new Map<string, number>();
      order.forEach((name, idx) => m.set(name, idx));
      archOrderCache.set(arch, m);
    }
    return archOrderCache.get(arch)!;
  };

  const releaseDataCache = new Map<string, Promise<ReleaseTagData | null>>();
  const checkConcurrency = 12;
  const candidateResults: Candidate[][] = Array.from({ length: pkgsList.length }, () => []);
  let nextPkgIdx = 0;

  const processPackage = async (pkgIdx: number): Promise<void> => {
    const p = pkgsList[pkgIdx];
    const recipePath = resolveRecipeFile(join(pkgsDir, p));
    if (!dag.recipes[p] && !recipePath) {
      return;
    }

    try {
      const r = dag.recipes[p] || parseRecipe(recipePath!);
      const isArchAll =
        r.arch === 'all' ||
        (Array.isArray(r.arches) && r.arches.length === 1 && r.arches[0] === 'all');
      const concreteArches = (r.arches || [r.arch || 'aarch64']).filter((a) => a !== 'all');
      const targetArches = isArchAll
        ? ['aarch64']
        : concreteArches.length > 0
          ? concreteArches
          : ['aarch64'];

      let maxZram = Number(r.resources?.zram ?? 0);
      let maxSwap = Number(r.resources?.swap ?? 16);
      let maxFreeSpace = Boolean(r.resources?.free_space ?? true);
      const explicitTmpfs = r.resources?.tmpfs !== undefined;
      let maxTmpfs = Math.min(6, Number(r.resources?.tmpfs ?? 2));

      const buildDepClauses = parseDependencyList(r.build_deps || []);
      const cleanBuildDeps = extractAllPackageNames(buildDepClauses);
      for (const depName of cleanBuildDeps) {
        const depRecipePath = resolveRecipeFile(join(pkgsDir, depName));
        if (depRecipePath) {
          const dr = dag.recipes[depName] || parseRecipe(depRecipePath);
          maxZram = Math.max(maxZram, Number(dr.resources.zram ?? 0));
          maxSwap = Math.max(maxSwap, Number(dr.resources.swap ?? 16));
          maxFreeSpace = maxFreeSpace || Boolean(dr.resources.free_space ?? true);
          if (!explicitTmpfs) {
            maxTmpfs = Math.max(maxTmpfs, Math.min(6, Number(dr.resources.tmpfs ?? 2)));
          }
        }
      }

      for (const targetArch of targetArches) {
        const checkArch = isArchAll ? 'all' : targetArch;
        let stateHash = r.state_hash || '';
        if (!isArchAll) {
          const recipeDir = existsSync(join(pkgsDir, p)) ? join(pkgsDir, p) : undefined;
          const shardRecipe: PackageRecipe = {
            ...r,
            arch: targetArch,
          };
          stateHash = computeStateHash(shardRecipe, recipeDir);
        }
        if (
          !forceRebuild &&
          stateHash &&
          (await checkExistingReleaseHash(p, stateHash, checkArch, r, releaseDataCache))
        ) {
          console.error(
            `Notice: Skipping matrix shard for ${p} [${checkArch}] (state_hash unchanged).`,
          );
          continue;
        }

        const pkgTimings = historicalDurations?.get(p);
        const rawEstimatedDurationSec =
          pkgTimings?.[checkArch] ??
          pkgTimings?.[targetArch] ??
          pkgTimings?.all ??
          medianObservedSec;
        const isDynamicHeavy = rawEstimatedDurationSec > dynamicHeavyThresholdSec;
        const PER_PKG_OVERHEAD_SEC = 15;
        const estimatedDurationSec = rawEstimatedDurationSec + PER_PKG_OVERHEAD_SEC;

        candidateResults[pkgIdx].push({
          pkg: p,
          targetArch,
          checkArch,
          isArchAll,
          heavy: Boolean(r.heavy_build || maxSwap > 16 || maxZram > 0 || isDynamicHeavy),
          cache: Boolean(r.cache),
          buildSystem: r.build_system || 'custom',
          zram: maxZram,
          swap: maxSwap,
          freeSpace: maxFreeSpace,
          tmpfs: maxTmpfs,
          force: forceRebuild,
          priority: getOrderForArch(targetArch).get(p) ?? 999,
          estimatedDurationSec,
        });
      }
    } catch (err: any) {
      console.error(`Notice: Failed to build matrix layer for ${p}: ${err.message}`);
    }
  };

  const workers = Array.from({ length: Math.min(checkConcurrency, pkgsList.length) }, async () => {
    while (nextPkgIdx < pkgsList.length) {
      const idx = nextPkgIdx++;
      await processPackage(idx);
    }
  });
  await Promise.all(workers);

  for (const batch of candidateResults) {
    candidates.push(...batch);
  }

  const heavyCandidates = candidates.filter((c) => c.heavy);
  const lightCandidates = candidates.filter((c) => !c.heavy);

  const shards: MatrixShard[] = [];
  for (const h of heavyCandidates) {
    shards.push({
      name: `${h.pkg}:${h.checkArch}`,
      package: h.pkg,
      packages: h.pkg,
      arch: h.targetArch,
      heavy: true,
      cache: h.cache,
      build_system: h.buildSystem,
      zram: h.zram,
      swap: h.swap,
      free_space: h.freeSpace,
      tmpfs: h.tmpfs,
      force: h.force,
      is_indep: h.isArchAll,
    });
  }

  const lightGroups = new Map<string, Candidate[]>();
  for (const c of lightCandidates) {
    const key = `${c.targetArch}:${c.isArchAll ? 'all' : 'arch'}`;
    const grp = lightGroups.get(key) || [];
    grp.push(c);
    lightGroups.set(key, grp);
  }

  // Absorb small arch-independent ('all') batches into the lightest concrete-arch shard
  // so they don't consume a dedicated runner slot for < 2 minutes of work.
  const absorbedAllCandidates: Candidate[] = [];
  const hasConcreteGroup = Array.from(lightGroups.keys()).some((k) => k.endsWith(':arch'));
  if (hasConcreteGroup) {
    for (const [key, grp] of Array.from(lightGroups.entries())) {
      if (!key.endsWith(':all')) {
        continue;
      }
      const grpDur = grp.reduce((sum, c) => sum + c.estimatedDurationSec, 0);
      if (grp.length <= 8 && grpDur <= 240) {
        absorbedAllCandidates.push(...grp);
        lightGroups.delete(key);
      }
    }
  }

  const maxSlotsAvailable = Math.max(lightGroups.size || 1, maxConcurrency - shards.length);
  const groupKeys = Array.from(lightGroups.keys());
  const groupTotalDuration = new Map<string, number>();
  let totalLightDuration = 0;
  for (const key of groupKeys) {
    const dur = lightGroups.get(key)!.reduce((sum, c) => sum + c.estimatedDurationSec, 0);
    groupTotalDuration.set(key, dur);
    totalLightDuration += dur;
  }

  // Target-makespan slot capping: match <= 80% of heaviest build (or 15m floor when no heavy
  // builds exist) using the fewest runner slots needed, cutting startup overhead & API calls.
  const maxHeavyDurationSec = heavyCandidates.reduce(
    (max, h) => Math.max(max, h.estimatedDurationSec),
    0,
  );
  const targetShardSec =
    maxHeavyDurationSec > 0 ? Math.max(900, Math.round(maxHeavyDurationSec * 0.8)) : 900;
  const minNeededSlots = groupKeys.reduce((sum, key) => {
    const grpLen = lightGroups.get(key)!.length;
    const grpDur = groupTotalDuration.get(key) ?? 0;
    return sum + Math.min(grpLen, Math.max(1, Math.ceil(grpDur / targetShardSec)));
  }, 0);
  const remainingSlots = Math.max(
    lightGroups.size || 1,
    Math.min(maxSlotsAvailable, minNeededSlots),
  );

  // Allocate available concurrency slots proportionally to each group's estimated build duration
  const groupSlotAlloc = new Map<string, number>();
  let allocatedSlots = 0;
  for (const key of groupKeys) {
    groupSlotAlloc.set(key, 1);
    allocatedSlots++;
  }
  const extraSlots = Math.max(0, remainingSlots - allocatedSlots);
  if (extraSlots > 0 && totalLightDuration > 0) {
    const remainders: Array<{ key: string; rem: number }> = [];
    let assignedExtra = 0;
    for (const key of groupKeys) {
      const grp = lightGroups.get(key)!;
      const idealTotal = (groupTotalDuration.get(key)! / totalLightDuration) * remainingSlots;
      const desiredExtra = Math.max(0, Math.min(grp.length - 1, Math.floor(idealTotal) - 1));
      groupSlotAlloc.set(key, 1 + desiredExtra);
      assignedExtra += desiredExtra;
      remainders.push({ key, rem: idealTotal - Math.floor(idealTotal) });
    }
    remainders.sort((a, b) => b.rem - a.rem);
    let left = extraSlots - assignedExtra;
    for (const { key } of remainders) {
      if (left <= 0) {
        break;
      }
      const cur = groupSlotAlloc.get(key)!;
      const grpLen = lightGroups.get(key)!.length;
      if (cur < grpLen) {
        groupSlotAlloc.set(key, cur + 1);
        left--;
      }
    }
  }

  for (const [key, group] of lightGroups) {
    const slots = Math.min(group.length, groupSlotAlloc.get(key) ?? 1);
    const pkgSetInGroup = new Set(group.map((c) => c.pkg));
    const depPkgsInGroup = new Set<string>();
    for (const c of group) {
      for (const d of dag.getDependents(c.pkg)) {
        if (d !== c.pkg && pkgSetInGroup.has(d)) {
          depPkgsInGroup.add(c.pkg);
          depPkgsInGroup.add(d);
        }
      }
    }

    const chunkTopological = (items: Candidate[], bucketCount: number): Candidate[][] => {
      const ordered = [...items].sort((a, b) => a.priority - b.priority);
      if (bucketCount <= 1) {
        return [ordered];
      }
      const totalDur = ordered.reduce((sum, c) => sum + c.estimatedDurationSec, 0) || 1;
      const targetChunkDur = totalDur / bucketCount;
      const result: Candidate[][] = [];
      let currentBatch: Candidate[] = [];
      let currentDur = 0;
      for (let i = 0; i < ordered.length; i++) {
        const cand = ordered[i];
        const remainingItems = ordered.length - i;
        const remainingBuckets = bucketCount - result.length;
        if (
          currentBatch.length > 0 &&
          remainingBuckets > 1 &&
          currentDur + cand.estimatedDurationSec > targetChunkDur &&
          remainingItems >= remainingBuckets
        ) {
          result.push(currentBatch);
          currentBatch = [];
          currentDur = 0;
        }
        currentBatch.push(cand);
        currentDur += cand.estimatedDurationSec;
      }
      if (currentBatch.length > 0) {
        result.push(currentBatch);
      }
      return result;
    };

    const packLpt = (
      items: Candidate[],
      bucketCount: number,
      seedBins: Candidate[][] = [],
    ): Candidate[][] => {
      const targetBins = Math.min(
        items.length + seedBins.length,
        Math.max(1, bucketCount, seedBins.length),
      );
      const bins: Array<{ items: Candidate[]; totalDur: number }> = Array.from(
        { length: targetBins },
        (_, idx) => {
          const seeded = seedBins[idx] ? [...seedBins[idx]] : [];
          return {
            items: seeded,
            totalDur: seeded.reduce((sum, c) => sum + c.estimatedDurationSec, 0),
          };
        },
      );
      const sorted = [...items].sort((a, b) => b.estimatedDurationSec - a.estimatedDurationSec);
      for (const cand of sorted) {
        bins.sort((a, b) => a.totalDur - b.totalDur);
        bins[0].items.push(cand);
        bins[0].totalDur += cand.estimatedDurationSec;
      }
      return bins
        .map((b) => b.items)
        .filter((b) => b.length > 0)
        .map((b) => b.sort((x, y) => x.priority - y.priority));
    };

    let batches: Candidate[][];
    if (slots <= 1) {
      batches = chunkTopological(group, 1);
    } else if (depPkgsInGroup.size === 0) {
      batches = packLpt(group, slots);
    } else if (depPkgsInGroup.size === group.length) {
      batches = chunkTopological(group, slots);
    } else {
      const depGroup = group.filter((c) => depPkgsInGroup.has(c.pkg));
      const indepGroup = group.filter((c) => !depPkgsInGroup.has(c.pkg));
      const depDur = depGroup.reduce((sum, c) => sum + c.estimatedDurationSec, 0);
      const totalDur = groupTotalDuration.get(key) || 1;
      if (
        slots >= 2 &&
        indepGroup.length > slots * 4 &&
        depGroup.length <= 4 &&
        depDur / totalDur < 0.15
      ) {
        // Seed the tiny depGroup into bin 0 BEFORE LPT packing so indepGroup balances around it
        // instead of creating a heavy tail after packing.
        const orderedDep = [...depGroup].sort((a, b) => a.priority - b.priority);
        batches = packLpt(indepGroup, slots, [orderedDep]);
      } else {
        const depSlots = Math.max(
          1,
          Math.min(depGroup.length, slots - 1, Math.round((depDur / totalDur) * slots)),
        );
        const depBatches = chunkTopological(depGroup, depSlots);
        const indepSlots = Math.max(1, slots - depBatches.length);
        batches = [...depBatches, ...packLpt(indepGroup, indepSlots)];
      }
    }

    for (const [batchIdx, batch] of batches.entries()) {
      const pkgs = batch.map((b) => b.pkg);
      const first = batch[0];
      const allIndep = batch.every((b) => b.isArchAll);
      const displayArch = allIndep ? 'all' : first.targetArch;
      const displayName =
        pkgs.length === 1
          ? `${first.pkg}:${displayArch}`
          : `batch-${batchIdx + 1} (${pkgs.length} pkgs):${displayArch}`;

      shards.push({
        name: displayName,
        package: first.pkg,
        packages: pkgs.join(' '),
        arch: first.targetArch,
        heavy: false,
        cache: batch.some((b) => b.cache),
        build_system: batch.every((b) => b.buildSystem === first.buildSystem)
          ? first.buildSystem
          : 'custom',
        zram: Math.max(...batch.map((b) => b.zram)),
        swap: Math.max(...batch.map((b) => b.swap)),
        free_space: pkgs.length >= 4 || batch.some((b) => b.freeSpace),
        tmpfs: Math.max(...batch.map((b) => b.tmpfs)),
        force: batch.some((b) => b.force),
        is_indep: allIndep,
      });
    }
  }

  // Spread any absorbed arch-independent ('all') packages across the lightest concrete-arch shards
  if (absorbedAllCandidates.length > 0) {
    const lightShards = shards.filter((s) => !s.heavy && !s.is_indep);
    if (lightShards.length > 0) {
      const shardDur = new Map<MatrixShard, number>();
      const candDur = new Map<string, number>();
      for (const c of lightCandidates) {
        const key = `${c.pkg}::${c.targetArch}`;
        if (!candDur.has(key)) {
          candDur.set(key, c.estimatedDurationSec);
        }
      }
      for (const s of lightShards) {
        const total = s.packages
          .split(/\s+/)
          .filter(Boolean)
          .reduce((sum, p) => sum + (candDur.get(`${p}::${s.arch}`) ?? 0), 0);
        shardDur.set(s, total);
      }

      const sortedAbsorbed = [...absorbedAllCandidates].sort(
        (a, b) => b.estimatedDurationSec - a.estimatedDurationSec,
      );
      for (const cand of sortedAbsorbed) {
        lightShards.sort((a, b) => (shardDur.get(a) ?? 0) - (shardDur.get(b) ?? 0));
        const targetShard = lightShards[0];
        const nextPkgs = [...targetShard.packages.split(/\s+/).filter(Boolean), cand.pkg];
        targetShard.packages = nextPkgs.join(' ');
        targetShard.name = targetShard.name.replace(/\(\d+ pkgs\)/, `(${nextPkgs.length} pkgs)`);
        targetShard.cache = targetShard.cache || cand.cache;
        targetShard.zram = Math.max(targetShard.zram, cand.zram);
        targetShard.swap = Math.max(targetShard.swap, cand.swap);
        targetShard.free_space = targetShard.free_space || cand.freeSpace || nextPkgs.length >= 4;
        targetShard.tmpfs = Math.max(targetShard.tmpfs, cand.tmpfs);
        targetShard.force = targetShard.force || cand.force;
        shardDur.set(targetShard, (shardDur.get(targetShard) ?? 0) + cand.estimatedDurationSec);
      }
    }
  }

  return shards;
}

export function splitMatrixByDeps(
  shards: MatrixShard[],
  dag: DependencyGraph,
): { prereq_matrix: MatrixShard[]; matrix: MatrixShard[] } {
  if (shards.length <= 1) {
    return { prereq_matrix: [], matrix: shards };
  }

  // Map "<pkg>::<arch>" and "<pkg>::all" to the shard index providing that package
  const providerIdx = new Map<string, number>();
  for (let i = 0; i < shards.length; i++) {
    const shard = shards[i];
    const pkgs = shard.packages.split(/\s+/).filter(Boolean);
    for (const pkg of pkgs) {
      providerIdx.set(`${pkg}::${shard.arch}`, i);
      const pkgRecipe = dag.recipes[pkg];
      const isPkgAll =
        shard.is_indep ||
        pkgRecipe?.arch === 'all' ||
        (Array.isArray(pkgRecipe?.arches) &&
          pkgRecipe.arches.length === 1 &&
          pkgRecipe.arches[0] === 'all');
      if (isPkgAll) {
        providerIdx.set(`${pkg}::all`, i);
      }
    }
  }

  const prereqIndices = new Set<number>();
  for (let i = 0; i < shards.length; i++) {
    const shard = shards[i];
    const pkgs = shard.packages.split(/\s+/).filter(Boolean);
    for (const pkg of pkgs) {
      const recipe = dag.recipes[pkg];
      if (!recipe) {
        continue;
      }
      const buildDeps = extractAllPackageNames(parseDependencyList(recipe.build_deps || []));
      for (const dep of buildDeps) {
        const owners = new Set<string>();
        if (dag.recipes[dep]) {
          owners.add(dep);
        }
        if (dag.subpackageMap[dep]) {
          owners.add(dag.subpackageMap[dep]);
        }
        for (const prov of dag.providersMap[dep] || []) {
          owners.add(prov.owner);
        }
        for (const owner of owners) {
          const idx =
            providerIdx.get(`${owner}::${shard.arch}`) ?? providerIdx.get(`${owner}::all`);
          if (idx !== undefined && idx !== i) {
            prereqIndices.add(idx);
          }
        }
      }
    }
  }

  if (prereqIndices.size === 0) {
    return { prereq_matrix: [], matrix: shards };
  }

  const prereq_matrix: MatrixShard[] = [];
  const matrix: MatrixShard[] = [];
  for (let i = 0; i < shards.length; i++) {
    if (prereqIndices.has(i)) {
      prereq_matrix.push(shards[i]);
    } else {
      matrix.push(shards[i]);
    }
  }
  return { prereq_matrix, matrix };
}

export async function getMissingReleasePackages(
  dag: DependencyGraph,
  repoSlug?: string,
  timingsOut?: Map<string, Record<string, number>>,
): Promise<string[]> {
  const slug =
    repoSlug || process.env.GITHUB_REPOSITORY || `${process.env.REPO_OWNER || 'OrgExe'}/RepoExe`;
  const token = process.env.GH_TOKEN || process.env.GITHUB_TOKEN;
  const headers: Record<string, string> = { 'User-Agent': 'RepoExe-Matrix-Generator' };
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  try {
    const releaseDebMap = new Map<string, Set<string>>();
    const pacmanAssets = new Set<string>();
    const partialReleases = new Set<string>();
    const snapshotOutPath = (process.env.RELEASES_SNAPSHOT_OUT || '').trim();
    const collectedReleases: Array<Record<string, unknown>> = [];
    let page = 1;
    let hasMore = true;

    while (hasMore) {
      const apiUrl = `https://api.github.com/repos/${slug}/releases?per_page=100&page=${page}`;
      let resp: Response | null = null;
      for (let attempt = 1; attempt <= 3; attempt++) {
        resp = await fetch(apiUrl, { headers, signal: AbortSignal.timeout(10000) });
        if (resp.ok) {
          break;
        }
        const retryable = resp.status === 403 || resp.status === 429 || resp.status >= 500;
        if (!retryable || attempt === 3) {
          break;
        }
        await Bun.sleep(attempt * 5000);
      }
      if (!resp || !resp.ok) {
        console.warn(
          `::warning:: Failed to fetch GitHub releases page ${page} (HTTP ${resp?.status ?? 'error'}); skipping missing-release sweep to avoid spurious rebuilds.`,
        );
        return [];
      }
      const releases = (await resp.json()) as Array<{
        tag_name?: string;
        body?: string;
        assets?: Array<{ name: string; state?: string }>;
      }>;
      if (!Array.isArray(releases) || releases.length === 0) {
        break;
      }
      if (snapshotOutPath) {
        collectedReleases.push(...(releases as Array<Record<string, unknown>>));
      }

      for (const rel of releases) {
        const tag = rel.tag_name || '';
        const debSet = releaseDebMap.get(tag) || new Set<string>();
        if (Array.isArray(rel.assets)) {
          for (const a of rel.assets) {
            if (typeof a?.name !== 'string' || (a.state && a.state !== 'uploaded')) {
              continue;
            }
            if (a.name.endsWith('.deb')) {
              debSet.add(a.name);
            } else if (tag.startsWith('pacman-') && a.name.endsWith('.pkg.tar.zst')) {
              pacmanAssets.add(a.name);
            }
          }
        }
        if (typeof rel.body === 'string' && rel.body.trim()) {
          try {
            const parsedBody = JSON.parse(rel.body);
            if (parsedBody && typeof parsedBody === 'object') {
              if (parsedBody.partial === true) {
                partialReleases.add(tag);
              }
              if (
                timingsOut &&
                parsedBody.build_durations &&
                typeof parsedBody.build_durations === 'object'
              ) {
                const durMap: Record<string, number> = {};
                for (const [k, v] of Object.entries(
                  parsedBody.build_durations as Record<string, unknown>,
                )) {
                  if (typeof v === 'number' && Number.isFinite(v) && v > 0) {
                    durMap[k] = v;
                  }
                }
                if (Object.keys(durMap).length > 0) {
                  timingsOut.set(tag, durMap);
                }
              }
            }
          } catch {}
        }
        releaseDebMap.set(tag, debSet);
      }

      if (releases.length < 100) {
        hasMore = false;
      } else {
        page++;
      }
    }

    if (snapshotOutPath) {
      try {
        writeFileSync(snapshotOutPath, JSON.stringify(collectedReleases));
      } catch (err) {
        console.warn(
          `::warning:: Failed to write releases snapshot to ${snapshotOutPath}: ${err instanceof Error ? err.message : String(err)}`,
        );
      }
    }

    const hasArchMatch = (
      debsList: string[],
      reqArch: string,
      expectedVer?: string,
      pkgPrefix?: string,
    ): boolean => {
      if (expectedVer && pkgPrefix) {
        if (reqArch === 'all') {
          return debsList.includes(`${pkgPrefix}_${expectedVer}_all.deb`);
        }
        const norm = ARCH_MAP[reqArch] || normalizeArch(reqArch);
        return (
          debsList.includes(`${pkgPrefix}_${expectedVer}_${norm}.deb`) ||
          (norm === 'aarch64' && debsList.includes(`${pkgPrefix}_${expectedVer}_arm64.deb`))
        );
      }
      if (reqArch === 'all') {
        return debsList.some((d) => d.endsWith('_all.deb'));
      }
      const norm = ARCH_MAP[reqArch] || normalizeArch(reqArch);
      return debsList.some(
        (d) => d.endsWith(`_${norm}.deb`) || (norm === 'aarch64' && d.endsWith('_arm64.deb')),
      );
    };

    const missing: string[] = [];
    for (const [pkgName, recipe] of Object.entries(dag.recipes)) {
      const debs = releaseDebMap.get(pkgName);
      if (!debs || debs.size === 0 || partialReleases.has(pkgName)) {
        missing.push(pkgName);
        continue;
      }

      const isArchAll =
        recipe.arch === 'all' ||
        (Array.isArray(recipe.arches) && recipe.arches.length === 1 && recipe.arches[0] === 'all');
      const concreteArches = (recipe.arches || [recipe.arch || 'aarch64'])
        .filter((a) => a !== 'all')
        .map(normalizeArch);
      const requiredArches = isArchAll
        ? ['all']
        : concreteArches.length > 0
          ? concreteArches
          : ['aarch64'];
      const debArray = Array.from(debs);
      const parentDebs = debArray.filter((d) => d.startsWith(`${pkgName}_`));
      const expectedVer = formatDebianFilenameVersion(recipe);

      const hasAnyCurrentParent = requiredArches.some((reqArch) =>
        hasArchMatch(parentDebs, reqArch, expectedVer, pkgName),
      );
      const isMissingParentArch = requiredArches.some(
        (reqArch) =>
          !hasArchMatch(parentDebs, reqArch) ||
          (hasAnyCurrentParent && !hasArchMatch(parentDebs, reqArch, expectedVer, pkgName)),
      );
      if (isMissingParentArch) {
        missing.push(pkgName);
        continue;
      }

      if (recipeMatchesFormat(recipe, 'pacman')) {
        const expectedPacmanVer = formatPacmanVersion(recipe).fullVersion;
        const isMissingPacmanArch = requiredArches.some((reqArch) => {
          const pacArch = mapArchToPacman(reqArch);
          return !pacmanAssets.has(`${pkgName}-${expectedPacmanVer}-${pacArch}.pkg.tar.zst`);
        });
        if (isMissingPacmanArch) {
          missing.push(pkgName);
          continue;
        }
      }

      // Check each declared child archive for its required arch (for 'all' children, check only designated producer)
      let isMissingChild = false;
      if (recipe.subpackages && typeof recipe.subpackages === 'object') {
        const designatedProducer =
          isArchAll || concreteArches.length === 0
            ? 'all'
            : concreteArches.includes('aarch64')
              ? 'aarch64'
              : concreteArches[0];
        const subNames = getSubpackageNames(recipe);
        const subEntries = Object.entries(recipe.subpackages);
        for (let idx = 0; idx < subEntries.length; idx++) {
          const [, subDef] = subEntries[idx];
          const subName = subNames[idx];
          if (!subDef || !subName) {
            continue;
          }
          const childDebs = debArray.filter((d) => d.startsWith(`${subName}_`));
          const isAutoDoc = (subDef as unknown) === 'auto:doc';
          const rawSubArch = isAutoDoc
            ? 'all'
            : typeof subDef === 'object' && subDef.arch
              ? subDef.arch
              : isArchAll
                ? 'all'
                : undefined;

          if (rawSubArch === 'all') {
            const childProducerArch =
              typeof subDef === 'object' && subDef.producer_arch
                ? normalizeArch(subDef.producer_arch)
                : designatedProducer;
            if (!hasArchMatch(childDebs, 'all')) {
              isMissingChild = true;
              break;
            }
            if (
              (hasAnyCurrentParent ||
                hasArchMatch(parentDebs, childProducerArch, expectedVer, pkgName)) &&
              !hasArchMatch(childDebs, 'all', expectedVer, subName)
            ) {
              isMissingChild = true;
              break;
            }
          } else {
            const childReqArches = rawSubArch ? [normalizeArch(rawSubArch)] : requiredArches;
            for (const cArch of childReqArches) {
              if (!hasArchMatch(childDebs, cArch)) {
                isMissingChild = true;
                break;
              }
              if (
                (hasAnyCurrentParent || hasArchMatch(parentDebs, cArch, expectedVer, pkgName)) &&
                !hasArchMatch(childDebs, cArch, expectedVer, subName)
              ) {
                isMissingChild = true;
                break;
              }
            }
            if (isMissingChild) {
              break;
            }
          }
        }
      }

      if (isMissingChild) {
        missing.push(pkgName);
      }
    }
    return missing;
  } catch {
    return [];
  }
}

export function getGitCommitMessages(repoRoot: string): string {
  const baseRef = (process.env.GITHUB_BASE_REF || '').trim();
  const eventBefore = (process.env.GITHUB_EVENT_BEFORE || '').trim();

  let logRange: string[] | null = null;
  if (baseRef) {
    logRange = [`origin/${baseRef}..HEAD`];
  } else if (eventBefore && eventBefore !== '0000000000000000000000000000000000000000') {
    const verifyBefore = spawnSync('git', ['rev-parse', '--verify', eventBefore], {
      cwd: repoRoot,
    });
    if (verifyBefore.status === 0) {
      logRange = [`${eventBefore}..HEAD`];
    }
  }

  if (logRange) {
    const res = spawnSync('git', ['log', '--format=%B', ...logRange], {
      cwd: repoRoot,
      encoding: 'utf-8',
    });
    if (res.status === 0 && res.stdout) {
      return res.stdout;
    }
  }

  const headRes = spawnSync('git', ['log', '-1', '--format=%B', 'HEAD'], {
    cwd: repoRoot,
    encoding: 'utf-8',
  });
  return headRes.status === 0 && headRes.stdout ? headRes.stdout : '';
}

export function matchesSkipBuildFlag(commitText: string): boolean {
  return /^\s*%ci:skip-build\s*$/im.test(commitText);
}

export function matchesSkipUploadTestFlag(commitText: string): boolean {
  return matchesSkipBuildFlag(commitText) || /^\s*%ci:skip-upload-test\s*$/im.test(commitText);
}

async function main(): Promise<void> {
  const repoRoot = resolve('.');
  const pkgsDir = join(repoRoot, 'pkg');
  const cliArgs = process.argv.slice(2).join(' ').trim();
  const rawInput = (cliArgs || process.env.TARGET_INPUT || '').trim();

  const dag = new DependencyGraph(pkgsDir);

  let targetPkgs: string[];
  let isExplicit = false;

  const commitText = getGitCommitMessages(repoRoot);
  const skipBuild = (!rawInput || rawInput === 'auto') && matchesSkipBuildFlag(commitText);
  const skipUploadTest = skipBuild || matchesSkipUploadTestFlag(commitText);

  const historicalDurations = new Map<string, Record<string, number>>();
  if (skipBuild) {
    targetPkgs = [];
  } else if (!rawInput || rawInput === 'auto') {
    const diffFiles = getGitDiffFiles(repoRoot);
    const changedPkgs = Array.from(getChangedPackages(repoRoot, dag));
    const isPullRequest = Boolean((process.env.GITHUB_BASE_REF || '').trim());

    if (changedPkgs.length > 0) {
      const missingPkgs = await getMissingReleasePackages(dag, undefined, historicalDurations);
      let selectedMissing = missingPkgs;
      if (isPullRequest && missingPkgs.length > 0) {
        const missingSet = new Set(missingPkgs);
        const requiredPrereqs = new Set<string>();
        const visited = new Set<string>(changedPkgs);
        const queue = [...changedPkgs];
        while (queue.length > 0) {
          const pkgName = queue.shift()!;
          const recipe = dag.recipes[pkgName];
          if (!recipe) {
            continue;
          }
          for (const dep of dag.getRecipeDepNames(recipe, undefined, true, true)) {
            if (!visited.has(dep)) {
              visited.add(dep);
              queue.push(dep);
              if (missingSet.has(dep)) {
                requiredPrereqs.add(dep);
              }
            }
          }
        }
        selectedMissing = Array.from(requiredPrereqs);
      }
      const candidatePkgs = new Set<string>([...changedPkgs, ...selectedMissing]);
      targetPkgs = parseTargetTokens(Array.from(candidatePkgs).join(' '), dag, pkgsDir);
    } else if (diffFiles.size > 0) {
      targetPkgs = [];
    } else {
      const missingPkgs = isPullRequest
        ? []
        : await getMissingReleasePackages(dag, undefined, historicalDurations);
      targetPkgs =
        missingPkgs.length > 0
          ? parseTargetTokens(missingPkgs.join(' '), dag, pkgsDir)
          : parseTargetTokens('all', dag, pkgsDir);
    }
  } else {
    await getMissingReleasePackages(dag, undefined, historicalDurations);
    targetPkgs = parseTargetTokens(rawInput, dag, pkgsDir);
    if (rawInput !== 'all' && rawInput !== 'all@all') {
      isExplicit = true;
    }
  }

  const fullMatrix = skipBuild
    ? []
    : await buildMatrixLayer(targetPkgs, pkgsDir, dag, isExplicit, 20, historicalDurations);
  const { prereq_matrix, matrix } = splitMatrixByDeps(fullMatrix, dag);
  console.log(
    JSON.stringify({
      prereq_matrix,
      matrix,
      skip_build: skipBuild,
      skip_upload_test: skipUploadTest,
    }),
  );
}

if (import.meta.main) {
  void main();
}
