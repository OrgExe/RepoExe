import { spawnSync } from 'node:child_process';
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';

import { resolveMirrorUrls } from '../core/mirrors.ts';
import { parseRecipe, resolveRecipeFile } from '../core/parser.ts';
import { findForbiddenRepoExeVars } from '../core/termux_sh_loader.ts';

export interface HealthReport {
  total_packages: number;
  valid_packages: number;
  invalid_packages: Array<{ package: string; error: string }>;
  warnings: Array<{ package: string; warning: string }>;
  build_systems: Record<string, number>;
}

export function auditRepositoryHealth(packagesDir: string): HealthReport {
  let totalPackages = 0;
  let validPackages = 0;
  const invalidPackages: Array<{ package: string; error: string }> = [];
  const warnings: Array<{ package: string; warning: string }> = [];
  const buildSystems: Record<string, number> = {};

  const shellBin = spawnSync('which', ['bash']).status === 0 ? 'bash' : 'sh';

  const entries = readdirSync(packagesDir, { withFileTypes: true })
    .filter((e) => e.isDirectory())
    .map((e) => e.name)
    .sort();

  for (const pkgName of entries) {
    const pkgDir = join(packagesDir, pkgName);
    const recipeFile = resolveRecipeFile(pkgDir);

    if (recipeFile) {
      totalPackages++;
      try {
        const isBuildSh = recipeFile.endsWith('build.sh');
        if (isBuildSh) {
          const content = readFileSync(recipeFile, 'utf-8');
          const forbidden = findForbiddenRepoExeVars(content);
          if (forbidden.length > 0) {
            throw new Error(
              `Forbidden RepoExe variable(s) in pure Termux build.sh: ${forbidden.join(', ')}. Move them to repoexe.ts.`,
            );
          }
          const syn = spawnSync('bash', ['-n', recipeFile], { encoding: 'utf-8' });
          if (syn.status !== 0) {
            throw new Error(
              `Shell syntax error in build.sh: ${syn.stderr?.trim() || 'Unknown error'}`,
            );
          }
        }
        const recipe = parseRecipe(recipeFile);

        // Validate phase names and shell syntax across all defined phase blocks
        const validPhases = new Set(['prepare', 'configure', 'make', 'install', 'test']);
        if (recipe.phases) {
          for (const [phaseName, scriptText] of Object.entries(recipe.phases)) {
            if (!validPhases.has(phaseName)) {
              throw new Error(
                `Unknown phase '${phaseName}' in '${pkgName}'. Valid phases are: prepare, configure, make, install, test.`,
              );
            }
            if (scriptText && typeof scriptText === 'string') {
              const res = spawnSync(shellBin, ['-n'], {
                input: scriptText,
                encoding: 'utf-8',
              });
              if (res.status !== 0) {
                const err = res.stderr?.trim() || 'Unknown shell syntax error';
                throw new Error(`Shell syntax error in phase '${phaseName}': ${err}`);
              }
            }
          }
        }

        // Validate patch naming and strict 4-digit zero-padded numbering
        const patchDir = join(pkgDir, 'patches');
        const patchEntries = existsSync(patchDir) ? readdirSync(patchDir) : [];
        for (const entryName of patchEntries) {
          const entryPath = join(patchDir, entryName);
          if (
            (entryName.endsWith('.patch') || entryName.endsWith('.diff')) &&
            (!existsSync(entryPath) || !statSync(entryPath).isFile())
          ) {
            throw new Error(`Patch entry '${entryName}' in '${patchDir}' is not a regular file.`);
          }
        }
        const patchesToValidate = patchEntries
          .filter((name) => {
            const entryPath = join(patchDir, name);
            return (
              existsSync(entryPath) &&
              statSync(entryPath).isFile() &&
              (name.endsWith('.patch') || name.endsWith('.diff'))
            );
          })
          .sort();
        for (const patch of patchesToValidate) {
          if (!/^\d{4}-[\w.-]+\.(patch|diff)$/.test(patch)) {
            throw new Error(
              `Invalid patch filename '${patch}' in '${pkgName}'. Patches must follow strict 4-digit zero-padded numbering (e.g. '0001-fix.patch').`,
            );
          }
        }

        // Validate mirror:// URLs strictly against repo defaults (ignore caller env overlays)
        const urlsToValidate: string[] = [];
        if (typeof recipe.source === 'string' && recipe.source) {
          urlsToValidate.push(recipe.source);
        }
        if (Array.isArray(recipe.sources)) {
          for (const s of recipe.sources) {
            if (typeof s === 'string' && s) {
              urlsToValidate.push(s);
            }
          }
        }
        if (Array.isArray(recipe.mirrors)) {
          for (const m of recipe.mirrors) {
            if (typeof m === 'string' && m) {
              urlsToValidate.push(m);
            }
          }
        }
        for (const rawUrl of urlsToValidate) {
          if (rawUrl.trim().startsWith('mirror://')) {
            resolveMirrorUrls(rawUrl, { ignoreEnv: true });
          }
        }

        const isSharedLib = Array.isArray(recipe.tags) && recipe.tags.includes('role::shared-lib');
        if (recipe.interface === 'gui' && !isSharedLib) {
          const installScript = recipe.phases?.install || '';
          const usesAutoInstall =
            /make\b[^\n]*\binstall\b|ninja\b[^\n]*\binstall\b|cmake\s+--install|meson\s+install|pip\s+install|setup\.py\s+install/.test(
              installScript,
            );
          if (!usesAutoInstall && !installScript.includes('.desktop')) {
            warnings.push({
              package: pkgName,
              warning: `GUI recipe '${pkgName}' uses a manual install phase without installing a .desktop file`,
            });
          }
        }

        validPackages++;
        const bs = recipe.build_system || 'custom';
        buildSystems[bs] = (buildSystems[bs] || 0) + 1;
      } catch (err: any) {
        invalidPackages.push({ package: pkgName, error: err.message || String(err) });
      }
    }
  }

  if (invalidPackages.length > 0) {
    for (const inv of invalidPackages) {
      console.error(`❌ [Health Error] ${inv.package}: ${inv.error}`);
    }
    const details = invalidPackages.map((inv) => `[${inv.package}] ${inv.error}`).join('; ');
    throw new Error(
      `Repository health check failed with ${invalidPackages.length} error(s): ${details}`,
    );
  }

  for (const w of warnings) {
    console.warn(`⚠️  [Health Warning] ${w.package}: ${w.warning}`);
  }

  return {
    total_packages: totalPackages,
    valid_packages: validPackages,
    invalid_packages: invalidPackages,
    warnings,
    build_systems: buildSystems,
  };
}
