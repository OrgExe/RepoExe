import { createHash } from 'node:crypto';
import {
  copyFileSync,
  existsSync,
  lstatSync,
  mkdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { join, resolve } from 'node:path';

const STATIC_SITE_FILES = ['index.html', 'style.css'] as const;

function shortContentHash(filePath: string): string {
  return createHash('sha256').update(readFileSync(filePath)).digest('hex').slice(0, 8);
}

/**
 * Builds and copies all static frontend assets and the install script into `siteDir`. Excludes
 * TypeScript source files (`app.ts`) from the published output.
 */
export async function buildSiteFrontend(repoRoot: string, siteDir: string): Promise<void> {
  const sPath = resolve(siteDir);
  const siteSrcDir = join(repoRoot, 'scripts', 'site');

  mkdirSync(sPath, { recursive: true });

  for (const file of STATIC_SITE_FILES) {
    const srcFile = join(siteSrcDir, file);
    if (existsSync(srcFile)) {
      copyFileSync(srcFile, join(sPath, file));
    }
  }

  const appTs = join(siteSrcDir, 'app.ts');
  if (existsSync(appTs)) {
    const buildRes = await Bun.build({
      entrypoints: [appTs],
      outdir: sPath,
      target: 'browser',
      minify: true,
    });
    if (!buildRes.success) {
      throw new Error(`Bun build failed for app.ts: ${JSON.stringify(buildRes.logs)}`);
    }
  }

  // Append content-hash query strings so browsers fetch updated JS/CSS immediately after deploy
  const outIndex = join(sPath, 'index.html');
  if (existsSync(outIndex)) {
    let html = readFileSync(outIndex, 'utf-8');
    const outCss = join(sPath, 'style.css');
    if (existsSync(outCss)) {
      html = html.replace('href="style.css"', `href="style.css?v=${shortContentHash(outCss)}"`);
    }
    const outJs = join(sPath, 'app.js');
    if (existsSync(outJs)) {
      html = html.replace('src="app.js"', `src="app.js?v=${shortContentHash(outJs)}"`);
    }
    writeFileSync(outIndex, html, 'utf-8');
  }

  // Ensure site/install is always a concrete file (never a symlink)
  const siteInstall = join(sPath, 'install');
  try {
    lstatSync(siteInstall);
    rmSync(siteInstall, { force: true });
  } catch {}

  const repoexeInstall = join(repoRoot, 'pkg', 'repoexe', 'install');
  const fallbackInstall = join(siteSrcDir, 'install');
  if (existsSync(repoexeInstall)) {
    copyFileSync(repoexeInstall, siteInstall);
  } else if (existsSync(fallbackInstall)) {
    copyFileSync(fallbackInstall, siteInstall);
  }

  const gpgKeyPath = join(repoRoot, 'scripts', 'repoexe.gpg');
  if (existsSync(gpgKeyPath)) {
    copyFileSync(gpgKeyPath, join(sPath, 'repoexe.gpg'));
  }

  await Bun.write(join(sPath, '.nojekyll'), '');
}

if (import.meta.main) {
  const repoRoot = resolve('.');
  const siteDir = resolve('site');
  await buildSiteFrontend(repoRoot, siteDir);
  console.log(`✓ Built site frontend at ${siteDir}`);
}
