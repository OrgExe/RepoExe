import { spawnSync } from 'node:child_process';
import { existsSync, readdirSync, rmSync } from 'node:fs';
import { join } from 'node:path';

import { PREFIX } from '../utils/properties.ts';

export interface MassageOptions {
  /** Termux prefix path (defaults to repo PREFIX). */
  prefix?: string;
  /** Package name used when checking/installing license files. */
  packageName?: string;
  /** Skip running termux-elf-cleaner (e.g. for host_tools packages). */
  skipElfCleaner?: boolean;
}

export interface MassageResult {
  removedFiles: string[];
  elfCleanerRan: boolean;
}

function walkAndRemove(
  dir: string,
  predicate: (fullPath: string, name: string) => boolean,
  removed: string[],
): void {
  if (!existsSync(dir)) {
    return;
  }
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = join(dir, entry.name);
    if (entry.isDirectory() && !entry.isSymbolicLink()) {
      walkAndRemove(full, predicate, removed);
    } else if (predicate(full, entry.name)) {
      rmSync(full, { force: true });
      removed.push(full);
    }
  }
}

/**
 * Applies standard Termux `termux_step_massage` hygiene rules to a staged tree:
 *
 * - Removes libtool `.la` files under `lib/`
 * - Removes `lib/charset.alias` and `share/info/dir`
 * - Runs `termux-elf-cleaner` automatically when installed on PATH
 */
export function runTermuxMassage(stageDir: string, opts: MassageOptions = {}): MassageResult {
  const prefix = (opts.prefix || PREFIX).replace(/^\/+/, '');
  const prefixRoot = join(stageDir, prefix);
  const removedFiles: string[] = [];

  // 1. Remove libtool .la files (Termux strictly excludes them)
  walkAndRemove(join(prefixRoot, 'lib'), (_full, name) => name.endsWith('.la'), removedFiles);

  // 2. Remove charset.alias and share/info/dir (conflicts across packages)
  for (const rel of [join('lib', 'charset.alias'), join('share', 'info', 'dir')]) {
    const target = join(prefixRoot, rel);
    if (existsSync(target)) {
      rmSync(target, { force: true });
      removedFiles.push(target);
    }
  }

  // 3. Run termux-elf-cleaner automatically if available
  let elfCleanerRan = false;
  if (!opts.skipElfCleaner) {
    const check = spawnSync('sh', ['-c', 'command -v termux-elf-cleaner >/dev/null 2>&1']);
    if (check.status === 0) {
      const elfTargets: string[] = [];
      for (const sub of ['bin', 'libexec', 'lib']) {
        const subDir = join(prefixRoot, sub);
        if (!existsSync(subDir)) {
          continue;
        }
        const collect = (d: string) => {
          for (const entry of readdirSync(d, { withFileTypes: true })) {
            const full = join(d, entry.name);
            if (entry.isDirectory() && !entry.isSymbolicLink()) {
              collect(full);
            } else if (entry.isFile() && !entry.isSymbolicLink()) {
              if (sub === 'lib' && !/\.so(\.|$)/.test(entry.name)) {
                continue;
              }
              elfTargets.push(full);
            }
          }
        };
        collect(subDir);
      }
      if (elfTargets.length > 0) {
        const cleanRes = spawnSync('termux-elf-cleaner', elfTargets, {
          encoding: 'utf-8',
        });
        elfCleanerRan = cleanRes.status === 0;
      }
    }
  }

  return { removedFiles, elfCleanerRan };
}
