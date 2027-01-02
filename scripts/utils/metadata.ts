import { existsSync, mkdirSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';

import { extractDebArch } from '../builders/debian.ts';
import { formatPacmanVersion } from '../builders/pacman.ts';
import { getExpectedAssetFilenames } from '../cli/prune.ts';
import { parseRecipe, resolveRecipeFile } from '../core/parser.ts';
import { formatDebianFilenameVersion } from '../core/version.ts';

export interface ReleaseAssetInfo {
  name: string;
  size: number;
  download_count: number;
  browser_download_url: string;
}

export function formatBytes(bytes?: number): string {
  if (!bytes || bytes <= 0) {
    return '0 B';
  }
  const k = 1024;
  const sizes = ['B', 'KB', 'MB', 'GB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return `${parseFloat((bytes / Math.pow(k, i)).toFixed(2))} ${sizes[i]}`;
}

export function generatePackagesJson(
  pkgDir?: string,
  outputFile?: string,
  artifactsDir?: string,
  releaseAssetMap?: Map<string, ReleaseAssetInfo[]>,
  publishableLocalAssets?: Set<string>,
): void {
  const repoRoot = resolve('.');
  const pkgsPath = pkgDir ? resolve(pkgDir) : join(repoRoot, 'pkg');
  const outPath = outputFile ? resolve(outputFile) : join(repoRoot, 'site', 'packages.json');
  const artPath = artifactsDir ? resolve(artifactsDir) : join(repoRoot, 'artifacts');

  mkdirSync(dirname(outPath), { recursive: true });

  const availableFiles = new Map<string, string>();
  if (existsSync(artPath)) {
    const collect = (dir: string) => {
      for (const entry of readdirSync(dir, { withFileTypes: true })) {
        const full = join(dir, entry.name);
        if (entry.isDirectory()) {
          collect(full);
        } else if (entry.isFile()) {
          if (
            publishableLocalAssets &&
            !entry.name.endsWith('.pkg.tar.zst') &&
            !publishableLocalAssets.has(full) &&
            !publishableLocalAssets.has(entry.name)
          ) {
            continue;
          }
          availableFiles.set(entry.name, full);
        }
      }
    };
    collect(artPath);
  }

  const items: Array<Record<string, any>> = [];

  if (existsSync(pkgsPath)) {
    const entries = readdirSync(pkgsPath, { withFileTypes: true })
      .filter((e) => e.isDirectory())
      .map((e) => e.name)
      .sort();

    for (const pName of entries) {
      const recipeFile = resolveRecipeFile(join(pkgsPath, pName));
      if (recipeFile) {
        try {
          const recipe = parseRecipe(recipeFile);
          const formats = recipe.formats || ['apt'];
          const uploaders = Array.isArray(recipe.uploaders)
            ? recipe.uploaders
            : recipe.uploaders
              ? [recipe.uploaders]
              : [];

          // Collect assets (merging remote release assets and local build artifacts by filename)
          const assetMap = new Map<string, Record<string, any>>();
          const remoteAssets = releaseAssetMap?.get(recipe.name);

          if (remoteAssets && remoteAssets.length > 0) {
            for (const asset of remoteAssets) {
              if (!asset.name.endsWith('.deb')) {
                continue;
              }
              const arch = extractDebArch(asset.name);
              assetMap.set(asset.name, {
                name: asset.name,
                arch,
                size: asset.size,
                size_formatted: formatBytes(asset.size),
                download_url: asset.browser_download_url,
                download_count: asset.download_count || 0,
              });
            }
          }

          const expectedFilenames = getExpectedAssetFilenames(recipe);

          for (const [filename, fullPath] of availableFiles.entries()) {
            if (
              publishableLocalAssets &&
              !publishableLocalAssets.has(fullPath) &&
              !publishableLocalAssets.has(filename)
            ) {
              continue;
            }
            if (
              filename.endsWith('.deb') &&
              expectedFilenames.has(filename) &&
              !assetMap.has(filename)
            ) {
              const arch = extractDebArch(filename);
              let size = 0;
              try {
                size = statSync(fullPath).size;
              } catch {}
              assetMap.set(filename, {
                name: filename,
                arch,
                size,
                size_formatted: formatBytes(size),
                download_url: `https://github.com/OrgExe/RepoExe/releases/download/${recipe.name}/${filename}`,
                download_count: 0,
              });
            }
          }

          const hasConfirmedOrLocalArchives = assetMap.size > 0;

          if (assetMap.size === 0 && !publishableLocalAssets) {
            const arches =
              recipe.arches && recipe.arches.length > 0
                ? recipe.arches
                : [recipe.arch || 'aarch64'];
            const verStr = formatDebianFilenameVersion(recipe);
            for (const debArch of arches) {
              const defaultName = `${recipe.name}_${verStr}_${debArch}.deb`;
              assetMap.set(defaultName, {
                name: defaultName,
                arch: debArch,
                size: 0,
                size_formatted: 'Release Asset',
                download_url: `https://github.com/OrgExe/RepoExe/releases/download/${recipe.name}/${defaultName}`,
                download_count: 0,
              });
            }
          }

          const assets = Array.from(assetMap.values());

          const pacmanAssetMap = new Map<string, Record<string, any>>();
          const expectedPacPrefix = `${recipe.name}-${formatPacmanVersion(recipe).fullVersion}-`;
          for (const [tag, tagAssets] of releaseAssetMap?.entries() ?? []) {
            if (!tag.startsWith('pacman-')) {
              continue;
            }
            for (const asset of tagAssets) {
              if (
                !asset.name.startsWith(expectedPacPrefix) ||
                !asset.name.endsWith('.pkg.tar.zst')
              ) {
                continue;
              }
              const arch = asset.name
                .slice(expectedPacPrefix.length, -'.pkg.tar.zst'.length)
                .trim();
              pacmanAssetMap.set(asset.name, {
                name: asset.name,
                arch: arch || 'any',
                size: asset.size,
                size_formatted: formatBytes(asset.size),
                download_url: asset.browser_download_url,
                download_count: asset.download_count || 0,
              });
            }
          }
          for (const [filename, fullPath] of availableFiles.entries()) {
            if (
              filename.startsWith(expectedPacPrefix) &&
              filename.endsWith('.pkg.tar.zst') &&
              !pacmanAssetMap.has(filename)
            ) {
              const arch = filename.slice(expectedPacPrefix.length, -'.pkg.tar.zst'.length).trim();
              let size = 0;
              try {
                size = statSync(fullPath).size;
              } catch {}
              const comp = recipe.component || 'main';
              const tagArch = arch === 'any' || !arch ? 'aarch64' : arch;
              pacmanAssetMap.set(filename, {
                name: filename,
                arch: arch || 'any',
                size,
                size_formatted: formatBytes(size),
                download_url: `https://github.com/OrgExe/RepoExe/releases/download/pacman-${comp}-${tagArch}/${filename}`,
                download_count: 0,
              });
            }
          }
          const archRank = (a: string): number => {
            const norm = a.toLowerCase();
            if (norm === 'aarch64' || norm === 'arm64') {
              return 0;
            }
            if (norm === 'arm' || norm === 'armv7h' || norm === 'armv7l' || norm === 'armhf') {
              return 1;
            }
            if (norm === 'x86_64' || norm === 'amd64') {
              return 2;
            }
            if (norm === 'i686' || norm === 'i386') {
              return 3;
            }
            if (norm === 'all' || norm === 'any') {
              return 4;
            }
            return 5;
          };
          assets.sort((a, b) => archRank(a.arch) - archRank(b.arch));
          const pacmanAssets = Array.from(pacmanAssetMap.values()).sort(
            (a, b) => archRank(a.arch) - archRank(b.arch),
          );

          const totalDownloads = [...assets, ...pacmanAssets].reduce(
            (acc, curr) => acc + (curr.download_count || 0),
            0,
          );

          items.push({
            name: recipe.name,
            version: recipe.version,
            revision: recipe.revision,
            epoch: recipe.epoch,
            description: recipe.description || `${recipe.name} binary package`,
            arch:
              recipe.arches && recipe.arches.length > 1
                ? recipe.arches.join(', ')
                : recipe.arch || 'aarch64',
            arches: recipe.arches || [recipe.arch || 'aarch64'],
            license: recipe.license || 'MIT',
            homepage: recipe.homepage || 'https://github.com/OrgExe/RepoExe',
            maintainer: recipe.maintainer || '@SjnExe',
            uploaders,
            component: recipe.component || 'main',
            section: recipe.section || undefined,
            priority: recipe.priority || 'optional',
            interface: recipe.interface || undefined,
            tags: recipe.tags || undefined,
            formats: Array.from(new Set(formats)).sort(),
            deps: recipe.deps,
            recommends: recipe.recommends,
            suggests: recipe.suggests,
            conflicts: recipe.conflicts,
            breaks: recipe.breaks,
            provides: recipe.provides,
            replaces: recipe.replaces,
            verified_built: hasConfirmedOrLocalArchives,
            assets,
            ...(pacmanAssets.length > 0 ? { pacman_assets: pacmanAssets } : {}),
            total_downloads: totalDownloads,
          });
        } catch {}
      }
    }
  }

  writeFileSync(outPath, JSON.stringify(items), 'utf-8');
  console.log(`✓ Generated ${outPath} with ${items.length} package entries.`);
}
