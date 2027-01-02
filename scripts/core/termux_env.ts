import { spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { join, resolve } from 'node:path';

import { PREFIX } from '../utils/properties.ts';

export const TERMUX_HOST_PLATFORM_MAP: Record<string, string> = {
  aarch64: 'aarch64-linux-android',
  arm64: 'aarch64-linux-android',
  arm: 'arm-linux-androideabi',
  armv7l: 'arm-linux-androideabi',
  x86_64: 'x86_64-linux-android',
  amd64: 'x86_64-linux-android',
  i686: 'i686-linux-android',
  x86: 'i686-linux-android',
};

export function getTermuxPackagesDir(repoRoot: string = resolve('.')): string {
  return process.env.TERMUX_PACKAGES_DIR || join(repoRoot, '.cache', 'termux-packages');
}

export function ensureTermuxPackages(repoRoot: string = resolve('.')): string {
  const dir = getTermuxPackagesDir(repoRoot);
  if (existsSync(join(dir, 'build-package.sh'))) {
    return dir;
  }
  const fetchScript = join(repoRoot, 'scripts', 'setup', 'fetch-termux.sh');
  const res = spawnSync('bash', [fetchScript], {
    stdio: 'inherit',
    env: { ...process.env, TERMUX_PACKAGES_DIR: dir },
  });
  if (res.status !== 0) {
    throw new Error(`Failed to fetch termux/termux-packages into ${dir}`);
  }
  return dir;
}

export interface TermuxEnvOptions {
  arch: string;
  apiLevel?: string;
  prefix?: string;
  srcDir?: string;
  buildDir?: string;
  hostBuildDir?: string;
  massageDir?: string;
  tmpDir?: string;
}

export function buildTermuxEnv(opts: TermuxEnvOptions): Record<string, string> {
  const arch = opts.arch === 'arm64' ? 'aarch64' : opts.arch;
  const prefix = opts.prefix || PREFIX;
  const hostPlatform = TERMUX_HOST_PLATFORM_MAP[arch] || 'aarch64-linux-android';
  const apiLevel = opts.apiLevel || process.env.TERMUX_PKG_API_LEVEL || '24';

  return {
    TERMUX_PREFIX: prefix,
    TERMUX_ARCH: arch,
    TERMUX_HOST_PLATFORM: hostPlatform,
    TERMUX_PKG_API_LEVEL: apiLevel,
    TERMUX_TOPDIR: opts.tmpDir || join(prefix, 'tmp', 'termux-build'),
    ...(opts.srcDir ? { TERMUX_PKG_SRCDIR: opts.srcDir } : {}),
    ...(opts.buildDir ? { TERMUX_PKG_BUILDDIR: opts.buildDir } : {}),
    ...(opts.hostBuildDir ? { TERMUX_PKG_HOSTBUILD_DIR: opts.hostBuildDir } : {}),
    ...(opts.massageDir ? { TERMUX_PKG_MASSAGEDIR: opts.massageDir } : {}),
    ...(opts.tmpDir ? { TERMUX_PKG_TMPDIR: opts.tmpDir } : {}),
  };
}
