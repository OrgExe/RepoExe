export const DEFAULT_MIRRORS: Readonly<Record<string, readonly string[]>> = {
  apache: [
    'https://dlcdn.apache.org',
    'https://downloads.apache.org',
    'https://archive.apache.org/dist',
  ],
  cpan: ['https://cpan.metacpan.org/authors/id', 'https://www.cpan.org/authors/id'],
  debian: [
    'https://deb.debian.org/debian',
    'https://mirrors.kernel.org/debian',
    'https://ftp.debian.org/debian',
  ],
  freedesktop: ['https://www.freedesktop.org/software'],
  gnome: ['https://download.gnome.org/sources'],
  gnu: [
    'https://mirrors.kernel.org/gnu',
    'https://ftpmirror.gnu.org/gnu',
    'https://ftp.gnu.org/gnu',
  ],
  gnupg: [
    'https://www.gnupg.org/ftp/gcrypt',
    'https://gnupg.org/ftp/gcrypt',
    'https://mirrors.dotsrc.org/gcrypt',
    'https://www.mirrorservice.org/sites/ftp.gnupg.org/gcrypt',
  ],
  kde: [
    'https://download.kde.org',
    'https://mirrors.dotsrc.org/kde',
    'https://mirror.netcologne.de/kde',
    'https://mirrors.mit.edu/kde',
    'https://ftp.gwdg.de/pub/linux/kde',
  ],
  kernel: ['https://cdn.kernel.org/pub', 'https://mirrors.kernel.org/pub'],
  nongnu: [
    'https://download-mirror.savannah.nongnu.org/releases',
    'https://download.savannah.nongnu.org/releases',
  ],
  pypi: ['https://files.pythonhosted.org/packages/source'],
  qt: [
    'https://download.qt.io',
    'https://qt.mirror.constant.com',
    'https://ftp.fau.de/qtproject',
    'https://mirror.accum.se/mirror/qt.io/qtproject',
    'https://ftp.jaist.ac.jp/pub/qtproject',
  ],
  savannah: [
    'https://download-mirror.savannah.gnu.org/releases',
    'https://download.savannah.gnu.org/releases',
  ],
  sourceforge: [
    'https://downloads.sourceforge.net/project',
    'https://versaweb.dl.sourceforge.net/project',
  ],
  tdf: [
    'https://download.documentfoundation.org',
    'https://ftp.osuosl.org/pub/tdf',
    'https://mirrors.dotsrc.org/tdf',
  ],
  termux: [
    'https://packages-cf.termux.dev/apt',
    'https://packages.termux.dev/apt',
    'https://mirror.mwt.me/termux',
    'https://grimler.se/termux',
  ],
  xfce: ['https://archive.xfce.org', 'https://mirror.netcologne.de/xfce'],
  xiph: ['https://downloads.xiph.org', 'https://ftp.osuosl.org/pub/xiph'],
  xorg: ['https://xorg.freedesktop.org/archive/individual', 'https://www.x.org/archive/individual'],
};

const MIRROR_NAME_RE = /^[a-zA-Z0-9_-]+$/;

function normalizeBaseUrl(url: string): string {
  return url.trim().replace(/\/+$/, '');
}

function isValidHttpsBase(url: string): boolean {
  return /^https:\/\/[^\s]+$/.test(url);
}

function parseJsonOverlay(envValue: string | undefined): Record<string, string[]> {
  if (!envValue || !envValue.trim()) {
    return {};
  }
  try {
    const parsed: unknown = JSON.parse(envValue);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      return {};
    }
    const result: Record<string, string[]> = {};
    for (const [key, val] of Object.entries(parsed)) {
      if (!MIRROR_NAME_RE.test(key)) {
        continue;
      }
      if (Array.isArray(val)) {
        const urls = val
          .filter((item): item is string => typeof item === 'string')
          .map(normalizeBaseUrl)
          .filter(isValidHttpsBase);
        if (urls.length > 0) {
          result[key] = urls;
        }
      } else if (typeof val === 'string') {
        const urls = val.split(/\s+/).map(normalizeBaseUrl).filter(isValidHttpsBase);
        if (urls.length > 0) {
          result[key] = urls;
        }
      }
    }
    return result;
  } catch {
    return {};
  }
}

export function getEffectiveMirrors(
  overrides?: Readonly<Record<string, readonly string[]>>,
  ignoreEnv = false,
): Record<string, string[]> {
  const effective: Record<string, string[]> = {};
  for (const [name, bases] of Object.entries(DEFAULT_MIRRORS)) {
    effective[name] = bases.map(normalizeBaseUrl);
  }
  if (!ignoreEnv) {
    const envOverlay = parseJsonOverlay(
      process.env.REPOEXE_MIRRORS_JSON || process.env.TERMUX_MIRRORS_JSON,
    );
    for (const [name, bases] of Object.entries(envOverlay)) {
      effective[name] = bases;
    }
  }
  if (overrides) {
    for (const [name, bases] of Object.entries(overrides)) {
      if (!MIRROR_NAME_RE.test(name)) {
        continue;
      }
      const urls = bases.map(normalizeBaseUrl).filter(isValidHttpsBase);
      if (urls.length > 0) {
        effective[name] = urls;
      }
    }
  }
  return effective;
}

export function getGitMirrorConfigArgs(gitMirrors?: Readonly<Record<string, string>>): string[] {
  const map: Record<string, string> = {};
  const raw = process.env.REPOEXE_GIT_MIRRORS_JSON;
  if (raw && raw.trim()) {
    try {
      const parsed: unknown = JSON.parse(raw);
      if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
        for (const [upstream, mirror] of Object.entries(parsed)) {
          if (
            typeof mirror === 'string' &&
            isValidHttpsBase(upstream) &&
            isValidHttpsBase(mirror)
          ) {
            map[upstream] = mirror;
          }
        }
      }
    } catch {}
  }
  if (gitMirrors) {
    for (const [upstream, mirror] of Object.entries(gitMirrors)) {
      if (isValidHttpsBase(upstream) && isValidHttpsBase(mirror)) {
        map[upstream] = mirror;
      }
    }
  }
  const args: string[] = [];
  for (const [upstream, mirror] of Object.entries(map)) {
    args.push('-c', `url.${mirror}.insteadOf=${upstream}`);
  }
  return args;
}

function matchesAtPathBoundary(url: string, base: string): string | null {
  if (!url.startsWith(base)) {
    return null;
  }
  const rest = url.slice(base.length);
  if (rest === '' || rest.startsWith('/') || rest.startsWith('?') || rest.startsWith('#')) {
    return rest;
  }
  return null;
}

function pushUnique(out: string[], seen: Set<string>, candidate: string): void {
  if (candidate && !seen.has(candidate)) {
    seen.add(candidate);
    out.push(candidate);
  }
}

export function resolveMirrorUrls(
  inputUrl: string,
  options?: {
    mirrors?: Readonly<Record<string, readonly string[]>>;
    fallbacks?: readonly string[];
    ignoreEnv?: boolean;
  },
): string[] {
  const effective = getEffectiveMirrors(options?.mirrors, options?.ignoreEnv);
  const out: string[] = [];
  const seen = new Set<string>();

  const expandSingle = (rawUrl: string): void => {
    const url = rawUrl.trim();
    if (!url) {
      return;
    }

    if (url.startsWith('mirror://')) {
      const remainder = url.slice('mirror://'.length);
      const slashIdx = remainder.indexOf('/');
      if (slashIdx <= 0) {
        throw new Error(`Invalid mirror URL (expected mirror://<name>/<path>): ${url}`);
      }
      const mirrorName = remainder.slice(0, slashIdx);
      const relPath = remainder.slice(slashIdx + 1);
      if (!MIRROR_NAME_RE.test(mirrorName)) {
        throw new Error(`Invalid mirror name '${mirrorName}' in URL: ${url}`);
      }
      if (!relPath || relPath.startsWith('/') || relPath.split('/').includes('..')) {
        throw new Error(`Invalid mirror path in URL: ${url}`);
      }
      const bases = effective[mirrorName];
      if (!bases || bases.length === 0) {
        throw new Error(`Unknown mirror group '${mirrorName}' in URL: ${url}`);
      }
      for (const base of bases) {
        pushUnique(out, seen, `${base}/${relPath}`);
      }
      return;
    }

    // Match against default upstream bases so overlay overrides still redirect
    // hardcoded upstream URLs, then fall back to effective bases for that group.
    let matchedGroup: string | null = null;
    let matchedRest: string | null = null;
    let matchedBaseLen = -1;

    for (const [group, bases] of Object.entries(DEFAULT_MIRRORS)) {
      for (const base of bases) {
        const norm = normalizeBaseUrl(base);
        const rest = matchesAtPathBoundary(url, norm);
        if (rest !== null && norm.length > matchedBaseLen) {
          matchedGroup = group;
          matchedRest = rest;
          matchedBaseLen = norm.length;
        }
      }
    }

    if (!matchedGroup) {
      for (const [group, bases] of Object.entries(effective)) {
        for (const base of bases) {
          const rest = matchesAtPathBoundary(url, base);
          if (rest !== null && base.length > matchedBaseLen) {
            matchedGroup = group;
            matchedRest = rest;
            matchedBaseLen = base.length;
          }
        }
      }
    }

    if (matchedGroup && matchedRest !== null) {
      const groupBases = effective[matchedGroup] || [];
      for (const base of groupBases) {
        pushUnique(out, seen, `${base}${matchedRest}`);
      }
      // Keep original URL last if an overlay replaced the group entirely and we
      // still want a last-resort fallback.
      pushUnique(out, seen, url);
      return;
    }

    pushUnique(out, seen, url);
  };

  expandSingle(inputUrl);
  if (options?.fallbacks) {
    for (const fb of options.fallbacks) {
      expandSingle(fb);
    }
  }

  return out;
}

export function getTermuxMirrorBaseUrls(
  overrides?: Readonly<Record<string, readonly string[]>>,
): string[] {
  const effective = getEffectiveMirrors(overrides);
  return effective.termux || [...DEFAULT_MIRRORS.termux];
}

export function ciGroupStart(title: string): void {
  if (process.env.GITHUB_ACTIONS === 'true') {
    console.log(`::group::${title}`);
  }
}

export function ciGroupEnd(): void {
  if (process.env.GITHUB_ACTIONS === 'true') {
    console.log('::endgroup::');
  }
}
