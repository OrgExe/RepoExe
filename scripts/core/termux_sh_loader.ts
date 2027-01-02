import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { basename, join, resolve } from 'node:path';

import { CANONICAL_ARCHES, normalizeArch } from './dependencies.ts';
import { buildTermuxEnv } from './termux_env.ts';
import type { PackageRecipe, RepoExeExtras, SubpackageDefinition } from './types.ts';

interface RawTermuxSubpackage {
  name: string;
  description?: string;
  depends?: string;
  conflicts?: string;
  replaces?: string;
  provides?: string;
  recommends?: string;
  suggests?: string;
  platformIndependent?: string;
  include?: string[];
}

interface RawTermuxMetadata {
  vars: Record<string, string>;
  arrays: Record<string, string[]>;
  functions: string[];
  subpackages: RawTermuxSubpackage[];
}

const ARCH_LIST = ['aarch64', 'arm', 'x86_64', 'i686'];

function getCacheDir(repoRoot: string = resolve('.')): string {
  return process.env.TERMUX_META_CACHE_DIR || join(repoRoot, '.cache', 'termux-meta');
}

function splitList(raw?: string): string[] {
  if (!raw) {
    return [];
  }
  return raw
    .split(/[\s,]+/)
    .map((s) => s.trim())
    .filter(Boolean);
}

/**
 * Splits Termux dependency strings (comma-separated, preserving version constraints like `foo (>=
 * 1.2)` and alternatives `foo | bar`).
 */
function splitTermuxDeps(raw?: string): string[] {
  if (!raw) {
    return [];
  }
  return raw
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
}

/** Rejects non-standard `REPOEXE_*` variables inside pure Termux `build.sh`. */
export function findForbiddenRepoExeVars(buildShContent: string): string[] {
  const hits = new Set<string>();
  const re = /^\s*(?:export\s+)?(REPOEXE_[A-Z0-9_]+)\s*=/gm;
  let match: RegExpExecArray | null;
  while ((match = re.exec(buildShContent)) !== null) {
    hits.add(match[1]);
  }
  return Array.from(hits);
}

function computeDirHash(pkgDir: string): string {
  const hash = createHash('sha256');
  const entries = readdirSync(pkgDir)
    .filter((f) => f === 'build.sh' || f.endsWith('.subpackage.sh') || f === 'repoexe.ts')
    .sort();
  for (const name of entries) {
    hash.update(name);
    hash.update('\0');
    hash.update(readFileSync(join(pkgDir, name)));
    hash.update('\0');
  }
  return hash.digest('hex');
}

const BASH_DUMP_SCRIPT = `
set -euo pipefail
PKG_DIR="$1"
BUILD_SH="$PKG_DIR/build.sh"

# Source pure Termux build.sh
# shellcheck source=/dev/null
source "$BUILD_SH"

# Emit selected metadata as NUL-free JSON using python3 or bun? Use python3 if available, else awk.
_emit_json_kv() {
  local key="$1"
  local val="$2"
  printf '%s\\037%s\\036' "$key" "$val"
}

for var in $(compgen -v TERMUX_PKG_); do
  # Skip arrays here; handled separately
  if declare -p "$var" 2>/dev/null | grep -q 'declare -a'; then
    continue
  fi
  _emit_json_kv "VAR:$var" "\${!var:-}"
done

for var in $(compgen -v TERMUX_PKG_); do
  if declare -p "$var" 2>/dev/null | grep -q 'declare -a'; then
    declare -n _arr="$var"
    joined=""
    for item in "\${_arr[@]:-}"; do
      if [ -n "$joined" ]; then
        joined="\${joined}\\035\${item}"
      else
        joined="\${item}"
      fi
    done
    unset -n _arr
    _emit_json_kv "ARR:$var" "$joined"
  fi
done

for fn in $(compgen -A function termux_step_); do
  _emit_json_kv "FN:$fn" "1"
done

shopt -s nullglob
for sub in "$PKG_DIR"/*.subpackage.sh; do
  sub_name="$(basename "$sub" .subpackage.sh)"
  (
    TERMUX_SUBPKG_DESCRIPTION=""
    TERMUX_SUBPKG_DEPENDS=""
    TERMUX_SUBPKG_CONFLICTS=""
    TERMUX_SUBPKG_REPLACES=""
    TERMUX_SUBPKG_PROVIDES=""
    TERMUX_SUBPKG_RECOMMENDS=""
    TERMUX_SUBPKG_SUGGESTS=""
    TERMUX_SUBPKG_PLATFORM_INDEPENDENT=""
    TERMUX_SUBPKG_INCLUDE=""
    # shellcheck source=/dev/null
    source "$sub"
    printf 'SUB:%s\\037%s\\035%s\\035%s\\035%s\\035%s\\035%s\\035%s\\035%s\\035%s\\036' \
      "$sub_name" \
      "\${TERMUX_SUBPKG_DESCRIPTION:-}" \
      "\${TERMUX_SUBPKG_DEPENDS:-}" \
      "\${TERMUX_SUBPKG_CONFLICTS:-}" \
      "\${TERMUX_SUBPKG_REPLACES:-}" \
      "\${TERMUX_SUBPKG_PROVIDES:-}" \
      "\${TERMUX_SUBPKG_RECOMMENDS:-}" \
      "\${TERMUX_SUBPKG_SUGGESTS:-}" \
      "\${TERMUX_SUBPKG_PLATFORM_INDEPENDENT:-}" \
      "\${TERMUX_SUBPKG_INCLUDE:-}"
  )
done
`;

function extractTermuxMetadata(pkgDir: string, arch: string = 'aarch64'): RawTermuxMetadata {
  const termuxEnv = buildTermuxEnv({ arch });
  const res = spawnSync('bash', ['-c', BASH_DUMP_SCRIPT, '_', pkgDir], {
    encoding: 'utf-8',
    env: {
      ...process.env,
      ...termuxEnv,
    },
  });
  if (res.status !== 0) {
    throw new Error(
      `Failed to evaluate Termux build.sh in '${pkgDir}': ${(res.stderr || res.stdout || '').trim()}`,
    );
  }

  const vars: Record<string, string> = {};
  const arrays: Record<string, string[]> = {};
  const functions: string[] = [];
  const subpackages: RawTermuxSubpackage[] = [];

  const records = (res.stdout || '').split('\x1e');
  for (const rec of records) {
    if (!rec) {
      continue;
    }
    const sepIdx = rec.indexOf('\x1f');
    if (sepIdx === -1) {
      continue;
    }
    const key = rec.slice(0, sepIdx);
    const val = rec.slice(sepIdx + 1);
    if (key.startsWith('VAR:')) {
      vars[key.slice(4)] = val;
    } else if (key.startsWith('ARR:')) {
      arrays[key.slice(4)] = val ? val.split('\x1d') : [];
    } else if (key.startsWith('FN:')) {
      functions.push(key.slice(3));
    } else if (key.startsWith('SUB:')) {
      const name = key.slice(4);
      const parts = val.split('\x1d');
      subpackages.push({
        name,
        description: parts[0] || undefined,
        depends: parts[1] || undefined,
        conflicts: parts[2] || undefined,
        replaces: parts[3] || undefined,
        provides: parts[4] || undefined,
        recommends: parts[5] || undefined,
        suggests: parts[6] || undefined,
        platformIndependent: parts[7] || undefined,
        include: parts[8] ? splitList(parts[8]) : [],
      });
    }
  }

  return { vars, arrays, functions, subpackages };
}

function resolveEpochAndVersion(rawVersion: string): { epoch: number; version: string } {
  const idx = rawVersion.indexOf(':');
  if (idx > 0 && /^\d+$/.test(rawVersion.slice(0, idx))) {
    return {
      epoch: parseInt(rawVersion.slice(0, idx), 10),
      version: rawVersion.slice(idx + 1),
    };
  }
  return { epoch: 0, version: rawVersion };
}

function resolveArches(vars: Record<string, string>): string[] {
  const isAll = (vars.TERMUX_PKG_PLATFORM_INDEPENDENT || '').toLowerCase() === 'true';
  if (isAll) {
    return ['all'];
  }
  const blacklisted = new Set(
    [
      ...splitList(vars.TERMUX_PKG_BLACKLISTED_ARCHES),
      ...splitList(vars.TERMUX_PKG_EXCLUDE_ARCHES),
    ].map(normalizeArch),
  );
  const filtered = ARCH_LIST.filter((a) => !blacklisted.has(a));
  return filtered.length > 0 ? filtered : [...ARCH_LIST];
}

function detectBuildSystem(vars: Record<string, string>, functions: string[]): string {
  if (functions.includes('termux_step_make') && functions.includes('termux_step_configure')) {
    return 'custom';
  }
  if ((vars.TERMUX_PKG_FORCE_CMAKE || '').toLowerCase() === 'true') {
    return 'cmake';
  }
  if ((vars.TERMUX_PKG_BUILD_IN_SRC || '').toLowerCase() === 'true') {
    return 'make';
  }
  return 'autotools';
}

export function loadTermuxBuildSh(
  pkgDir: string,
  repoRoot: string = resolve('.'),
  useCache: boolean = true,
): PackageRecipe {
  const absPkgDir = resolve(pkgDir);
  const buildShPath = join(absPkgDir, 'build.sh');
  if (!existsSync(buildShPath)) {
    throw new Error(`Missing build.sh in ${absPkgDir}`);
  }

  const buildShContent = readFileSync(buildShPath, 'utf-8');
  const forbidden = findForbiddenRepoExeVars(buildShContent);
  if (forbidden.length > 0) {
    throw new Error(
      `Forbidden RepoExe variable(s) in pure Termux build.sh (${buildShPath}): ${forbidden.join(', ')}. Move RepoExe-only config to repoexe.ts.`,
    );
  }

  const stateHash = computeDirHash(absPkgDir);
  const cacheDir = getCacheDir(repoRoot);
  const cacheFile = join(cacheDir, `${basename(absPkgDir)}-${stateHash.slice(0, 16)}.json`);

  let meta: RawTermuxMetadata | null = null;
  if (useCache && existsSync(cacheFile)) {
    try {
      meta = JSON.parse(readFileSync(cacheFile, 'utf-8')) as RawTermuxMetadata;
    } catch {
      meta = null;
    }
  }
  if (!meta) {
    meta = extractTermuxMetadata(absPkgDir);
    if (useCache) {
      try {
        mkdirSync(cacheDir, { recursive: true });
        writeFileSync(cacheFile, JSON.stringify(meta), 'utf-8');
      } catch {
        // Ignore cache write failures in read-only sandboxes
      }
    }
  }

  let extras: RepoExeExtras = {};
  const extrasPath = join(absPkgDir, 'repoexe.ts');
  if (existsSync(extrasPath)) {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const mod = require(extrasPath) as { default?: RepoExeExtras };
    extras = (mod.default || mod) as RepoExeExtras;
  }

  const { vars, arrays, functions, subpackages } = meta;
  const pkgName = basename(absPkgDir);
  const rawVer = vars.TERMUX_PKG_VERSION || '';
  const { epoch, version } = resolveEpochAndVersion(rawVer);
  const revision = vars.TERMUX_PKG_REVISION ? parseInt(vars.TERMUX_PKG_REVISION, 10) || 0 : 0;
  const arches = resolveArches(vars);
  const primaryArch = arches[0];

  if (!CANONICAL_ARCHES.has(primaryArch)) {
    throw new Error(`Unsupported primary architecture '${primaryArch}' for package '${pkgName}'`);
  }

  const normalizeTermuxSrcUrl = (u: string): string => {
    const trimmed = u.trim();
    const isGit = trimmed.startsWith('git+');
    const clean = isGit ? trimmed.slice(4) : trimmed;
    const gitBranch = (vars.TERMUX_PKG_GIT_BRANCH || '').trim();
    if (isGit && gitBranch && !clean.includes('#')) {
      return `${clean}#${gitBranch}`;
    }
    return clean;
  };
  const rawSrcUrls = (
    arrays.TERMUX_PKG_SRCURL || (vars.TERMUX_PKG_SRCURL ? [vars.TERMUX_PKG_SRCURL] : [])
  )
    .map(normalizeTermuxSrcUrl)
    .filter(Boolean);
  const srcUrl = rawSrcUrls[0] || null;
  const sha256 =
    vars.TERMUX_PKG_SHA256 || (arrays.TERMUX_PKG_SHA256 && arrays.TERMUX_PKG_SHA256[0]) || null;

  const subpkgMap: Record<string, SubpackageDefinition> = {};
  for (const sub of subpackages) {
    subpkgMap[sub.name] = {
      name: sub.name,
      description: sub.description || `${sub.name} subpackage for ${pkgName}`,
      arch: (sub.platformIndependent || '').toLowerCase() === 'true' ? 'all' : undefined,
      include: sub.include || [],
      deps: splitTermuxDeps(sub.depends),
      conflicts: splitTermuxDeps(sub.conflicts),
      replaces: splitTermuxDeps(sub.replaces),
      provides: splitTermuxDeps(sub.provides),
      recommends: splitTermuxDeps(sub.recommends),
      suggests: splitTermuxDeps(sub.suggests),
      parent_dep: 'exact',
    };
  }

  const uploaders = Array.isArray(extras.uploaders)
    ? extras.uploaders
    : typeof extras.uploaders === 'string'
      ? extras.uploaders
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean)
      : [];

  return {
    name: pkgName,
    version,
    epoch,
    revision,
    arch: primaryArch,
    arches,
    description: vars.TERMUX_PKG_DESCRIPTION || '',
    license: vars.TERMUX_PKG_LICENSE || 'MIT',
    homepage: vars.TERMUX_PKG_HOMEPAGE || '',
    maintainer: vars.TERMUX_PKG_MAINTAINER || '@SjnExe',
    uploaders,
    component: extras.component || (extras.interface === 'gui' ? 'gui' : 'main'),
    section: extras.section,
    priority: extras.priority || (vars.TERMUX_PKG_ESSENTIAL === 'true' ? 'required' : 'optional'),
    interface: extras.interface,
    tags: extras.tags,
    build_system: detectBuildSystem(vars, functions),
    source: srcUrl,
    sources: rawSrcUrls,
    mirrors: extras.mirrors || [],
    sha256: sha256 && sha256 !== 'SKIP_CHECKSUM' ? sha256 : null,
    formats: extras.formats || ['apt'],
    build_deps: Array.from(
      new Set([
        ...splitTermuxDeps(vars.TERMUX_PKG_DEPENDS),
        ...splitTermuxDeps(vars.TERMUX_PKG_BUILD_DEPENDS),
      ]),
    ),
    deps: splitTermuxDeps(vars.TERMUX_PKG_DEPENDS),
    recommends: splitTermuxDeps(vars.TERMUX_PKG_RECOMMENDS),
    suggests: splitTermuxDeps(vars.TERMUX_PKG_SUGGESTS),
    conflicts: splitTermuxDeps(vars.TERMUX_PKG_CONFLICTS),
    provides: splitTermuxDeps(vars.TERMUX_PKG_PROVIDES),
    replaces: splitTermuxDeps(vars.TERMUX_PKG_REPLACES),
    breaks: splitTermuxDeps(vars.TERMUX_PKG_BREAKS),
    enhances: splitTermuxDeps(vars.TERMUX_PKG_ENHANCES),
    subpackages: Object.keys(subpkgMap).length > 0 ? subpkgMap : undefined,
    maintainer_scripts: extras.maintainer_scripts,
    resources: extras.resources || {},
    heavy_build: Boolean(extras.heavy_build ?? false),
    host_tools: Boolean(extras.host_tools ?? false),
    cache: Boolean(extras.cache ?? false),
    auto_update: (vars.TERMUX_PKG_AUTO_UPDATE || '').toLowerCase() === 'true',
    update_strategy: extras.update_strategy || vars.TERMUX_PKG_UPDATE_METHOD || null,
    update_config: extras.update_config,
    version_scheme: extras.version_scheme,
    custom_update_cmd: extras.custom_update_cmd || null,
    cflags: null,
    cxxflags: null,
    ldflags: null,
    phases: extras.test ? { test: extras.test } : {},
    vars,
    env: {},
    toolchains: {},
    state_hash: stateHash.slice(0, 16),
    ndk: extras.ndk,
  };
}
