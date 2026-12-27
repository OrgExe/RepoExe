import { formatDebianFilenameVersion, formatDebianVersion } from '../core/version.ts';

export interface PackageAsset {
  name: string;
  arch: string;
  size?: number;
  size_formatted?: string;
  download_url: string;
  download_count?: number;
}

export interface PackageItem {
  name: string;
  version: string;
  revision?: number;
  epoch?: number;
  description: string;
  arch: string;
  arches?: string[];
  license: string;
  homepage: string;
  maintainer: string;
  uploaders?: string[] | string;
  component?: string;
  section?: string;
  priority?: string;
  interface?: string;
  tags?: string[];
  formats?: string[];
  deps?: string[];
  recommends?: string[];
  suggests?: string[];
  conflicts?: string[];
  breaks?: string[];
  provides?: string[];
  replaces?: string[];
  verified_built?: boolean;
  assets?: PackageAsset[];
  total_downloads?: number;
}

export type SortMode = 'name' | 'name-desc' | 'downloads' | 'size';
export type ViewMode = 'grid' | 'list';

interface IndexedPackage {
  pkg: PackageItem;
  lowerName: string;
  lowerDesc: string;
  lowerSection: string;
  iface: string;
  arches: string[];
  tagsLower: string[];
  minSize: number;
  searchHaystack: string;
}

interface FilterState {
  search: string;
  iface: string;
  arch: string;
  section: string;
  tag: string;
  sort: SortMode;
  view: ViewMode;
}

const REPO_GITHUB_URL = 'https://github.com/OrgExe/RepoExe';
const DEFAULT_INSTALL_CMD = 'curl -sL https://orgexe.github.io/RepoExe/install | sh';
const DEFAULT_TITLE = 'RepoExe • Termux APT Repository';
const BATCH_SIZE = 60;
const SEARCH_DEBOUNCE_MS = 120;
const VIEW_STORAGE_KEY = 'repoexe.site.view';

const DEFAULT_FILTER_STATE: FilterState = {
  search: '',
  iface: 'all',
  arch: 'all',
  section: 'all',
  tag: 'all',
  sort: 'name',
  view: 'grid',
};

const TAG_LABEL_MAP: Record<string, string> = {
  sdl: 'SDL',
  gtk: 'GTK',
  qt: 'Qt',
  tk: 'Tk',
  fltk: 'FLTK',
  ncurses: 'ncurses',
  x11: 'X11',
  cli: 'CLI',
  gui: 'GUI',
  tui: 'TUI',
  rpg: 'RPG',
  fps: 'FPS',
};

let packagesData: PackageItem[] = [];
let indexedPackages: IndexedPackage[] = [];
let packageByLowerName = new Map<string, PackageItem>();

let state: FilterState = { ...DEFAULT_FILTER_STATE };
let lastFilteredPackages: PackageItem[] = [];
let visibleLimit = BATCH_SIZE;
let lastCatalogScrollY = 0;
let searchDebounceTimer: number | undefined;
let tagsDrawerOpen = false;
let wasOnDetailView = false;
let pendingSearchFocus = false;

const copyResetTimers = new WeakMap<HTMLElement, number>();

export function escapeHtml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function isSafeHttpUrl(url?: string): boolean {
  if (!url) return false;
  return /^https?:\/\/\S+$/i.test(url.trim());
}

export { formatDebianFilenameVersion, formatDebianVersion };

export function formatVersionDisplay(
  pkg: Pick<PackageItem, 'version' | 'revision' | 'epoch'>,
): string {
  if (!pkg.version) return '';
  return `v${formatDebianVersion(pkg)}`;
}

export function getPackageInterface(pkg: Pick<PackageItem, 'interface' | 'component'>): string {
  return (pkg.interface || (pkg.component === 'gui' ? 'gui' : 'cli')).toLowerCase();
}

export function getPackageArches(pkg: Pick<PackageItem, 'arch' | 'arches' | 'assets'>): string[] {
  const seen = new Set<string>();
  const add = (value?: string): void => {
    const clean = (value || '').trim().toLowerCase();
    if (clean) seen.add(clean);
  };

  if (Array.isArray(pkg.assets) && pkg.assets.length > 0) {
    for (const ast of pkg.assets) add(ast.arch);
  }
  if (seen.size === 0 && Array.isArray(pkg.arches)) {
    for (const a of pkg.arches) add(a);
  }
  if (seen.size === 0 && pkg.arch) {
    for (const a of pkg.arch.split(',')) add(a);
  }
  return Array.from(seen);
}

function getPackageMinSize(pkg: PackageItem): number {
  if (!Array.isArray(pkg.assets) || pkg.assets.length === 0) return Number.POSITIVE_INFINITY;
  let min = Number.POSITIVE_INFINITY;
  for (const ast of pkg.assets) {
    if (typeof ast.size === 'number' && ast.size > 0 && ast.size < min) {
      min = ast.size;
    }
  }
  return min;
}

function buildIndexedPackage(pkg: PackageItem): IndexedPackage {
  const lowerName = (pkg.name || '').toLowerCase();
  const lowerDesc = (pkg.description || '').toLowerCase();
  const lowerSection = (pkg.section || '').trim().toLowerCase();
  const iface = getPackageInterface(pkg);
  const arches = getPackageArches(pkg);
  const tagsLower = Array.isArray(pkg.tags)
    ? pkg.tags.map((t) => t.trim().toLowerCase()).filter(Boolean)
    : [];
  const depsLower = Array.isArray(pkg.deps) ? pkg.deps.map((d) => d.toLowerCase()) : [];

  const searchParts = [
    lowerName,
    lowerDesc,
    lowerSection,
    iface,
    (pkg.license || '').toLowerCase(),
    ...arches,
    ...tagsLower.map((t) => t.replace(/[:_-]+/g, ' ')),
    ...tagsLower,
    ...depsLower,
  ];

  return {
    pkg,
    lowerName,
    lowerDesc,
    lowerSection,
    iface,
    arches,
    tagsLower,
    minSize: getPackageMinSize(pkg),
    searchHaystack: searchParts.join(' '),
  };
}

export function formatTagLabel(tag: string): string {
  const stripped = tag.includes('::') ? tag.slice(tag.indexOf('::') + 2) : tag;
  return stripped
    .split(':')
    .map((part) =>
      part
        .split(/[-_]/)
        .filter(Boolean)
        .map((word) => {
          const lower = word.toLowerCase();
          return TAG_LABEL_MAP[lower] || word.charAt(0).toUpperCase() + word.slice(1);
        })
        .join(' '),
    )
    .join(': ');
}

export function buildFallbackAssetUrl(
  pkg: Pick<PackageItem, 'name' | 'version' | 'revision' | 'epoch'>,
  arch: string,
): string {
  const debVer = formatDebianFilenameVersion(pkg);
  const encodedName = encodeURIComponent(pkg.name);
  const filename = encodeURIComponent(`${pkg.name}_${debVer}_${arch}.deb`);
  return `${REPO_GITHUB_URL}/releases/download/${encodedName}/${filename}`;
}

export function parsePackageHash(hash: string): string | null {
  const trimmed = hash.trim();
  if (!trimmed.startsWith('#/pkg/')) return null;
  try {
    const pkgName = decodeURIComponent(trimmed.slice(6)).trim();
    return pkgName || null;
  } catch {
    return null;
  }
}

export function parseFilterHash(hash: string): Partial<FilterState> {
  const trimmed = hash.trim();
  if (!trimmed.startsWith('#/?')) return {};
  const params = new URLSearchParams(trimmed.slice(3));
  const out: Partial<FilterState> = {};

  const q = params.get('q');
  if (q !== null) out.search = q;

  const iface = params.get('iface');
  if (iface) out.iface = iface.toLowerCase();

  const arch = params.get('arch');
  if (arch) out.arch = arch.toLowerCase();

  const section = params.get('section');
  if (section) out.section = section.toLowerCase();

  const tag = params.get('tag');
  if (tag) out.tag = tag.toLowerCase();

  const sort = params.get('sort');
  if (sort === 'name' || sort === 'name-desc' || sort === 'downloads' || sort === 'size') {
    out.sort = sort;
  }

  const view = params.get('view');
  if (view === 'grid' || view === 'list') {
    out.view = view;
  }

  return out;
}

export function buildFilterHash(s: FilterState): string {
  const params = new URLSearchParams();
  if (s.search.trim()) params.set('q', s.search.trim());
  if (s.iface !== 'all') params.set('iface', s.iface);
  if (s.arch !== 'all') params.set('arch', s.arch);
  if (s.section !== 'all') params.set('section', s.section);
  if (s.tag !== 'all') params.set('tag', s.tag);
  if (s.sort !== 'name') params.set('sort', s.sort);
  if (s.view !== 'grid') params.set('view', s.view);
  const qs = params.toString();
  return qs ? `#/?${qs}` : '';
}

function scoreSearchMatch(entry: IndexedPackage, query: string): number {
  if (!query) return 0;
  if (entry.lowerName === query) return 0;
  if (entry.lowerName.startsWith(query)) return 1;
  if (entry.lowerName.includes(query)) return 2;
  if (entry.tagsLower.some((t) => t.includes(query))) return 3;
  if (entry.lowerDesc.includes(query)) return 4;
  return 5;
}

export function filterAndSortPackages(
  items: PackageItem[],
  options: {
    search?: string;
    iface?: string;
    arch?: string;
    section?: string;
    tag?: string;
    sort?: SortMode;
  },
): PackageItem[] {
  const indexed =
    items === packagesData && indexedPackages.length === items.length
      ? indexedPackages
      : items.map(buildIndexedPackage);

  const search = (options.search || '').trim().toLowerCase();
  const iface = (options.iface || 'all').toLowerCase();
  const arch = (options.arch || 'all').toLowerCase();
  const section = (options.section || 'all').toLowerCase();
  const tag = (options.tag || 'all').toLowerCase();
  const sort = options.sort || 'name';

  const filtered = indexed.filter((entry) => {
    if (iface !== 'all' && entry.iface !== iface && entry.iface !== 'both') {
      return false;
    }
    if (arch !== 'all' && !entry.arches.includes(arch) && !entry.arches.includes('all')) {
      return false;
    }
    if (section !== 'all' && entry.lowerSection !== section) {
      return false;
    }
    if (tag !== 'all' && !entry.tagsLower.includes(tag)) {
      return false;
    }
    if (!search) return true;
    return entry.searchHaystack.includes(search);
  });

  const sorted = [...filtered].sort((a, b) => {
    if (search && (sort === 'name' || sort === 'name-desc')) {
      const scoreDiff = scoreSearchMatch(a, search) - scoreSearchMatch(b, search);
      if (scoreDiff !== 0) return scoreDiff;
    }
    if (sort === 'downloads') {
      const diff = (b.pkg.total_downloads ?? 0) - (a.pkg.total_downloads ?? 0);
      return diff !== 0 ? diff : a.lowerName.localeCompare(b.lowerName);
    }
    if (sort === 'size') {
      const diff = a.minSize === b.minSize ? 0 : a.minSize - b.minSize;
      return diff !== 0 ? diff : a.lowerName.localeCompare(b.lowerName);
    }
    if (sort === 'name-desc') {
      return b.lowerName.localeCompare(a.lowerName);
    }
    return a.lowerName.localeCompare(b.lowerName);
  });

  return sorted.map((entry) => entry.pkg);
}

function formatUser(userStr: string): string {
  if (!userStr) return '';
  const trimmed = userStr.trim();
  if (trimmed.startsWith('@') && trimmed.length > 1) {
    const handle = trimmed.slice(1);
    return `<a href="https://github.com/${encodeURIComponent(handle)}" target="_blank" rel="noopener" class="author-link">${escapeHtml(trimmed)}</a>`;
  }
  return escapeHtml(trimmed);
}

async function writeToClipboard(text: string): Promise<void> {
  if (navigator.clipboard?.writeText) {
    try {
      await navigator.clipboard.writeText(text);
      return;
    } catch {
      // Fallback for non-HTTPS or restricted WebView contexts
    }
  }

  const textarea = document.createElement('textarea');
  textarea.value = text;
  textarea.setAttribute('readonly', '');
  textarea.style.position = 'fixed';
  textarea.style.opacity = '0';
  document.body.appendChild(textarea);
  textarea.select();
  const ok = document.execCommand('copy');
  document.body.removeChild(textarea);
  if (!ok) {
    throw new Error('Clipboard copy failed');
  }
}

export async function copyText(text: string, triggerEl: HTMLElement): Promise<void> {
  if (!triggerEl.dataset.defaultHtml) {
    triggerEl.dataset.defaultHtml = triggerEl.innerHTML;
  }
  const defaultHtml = triggerEl.dataset.defaultHtml;

  const existingTimer = copyResetTimers.get(triggerEl);
  if (existingTimer !== undefined) {
    window.clearTimeout(existingTimer);
  }

  try {
    await writeToClipboard(text);
    triggerEl.classList.add('copied');
    const hasLabel = Boolean(triggerEl.querySelector('span'));
    triggerEl.innerHTML = hasLabel
      ? '<span aria-hidden="true">✓</span><span>Copied!</span>'
      : '<span style="color: var(--term-green); font-size: 0.75rem; font-weight: 600;">✓</span>';

    const timer = window.setTimeout(() => {
      triggerEl.classList.remove('copied');
      triggerEl.innerHTML = defaultHtml;
      copyResetTimers.delete(triggerEl);
    }, 1500);
    copyResetTimers.set(triggerEl, timer);
  } catch (err) {
    triggerEl.classList.remove('copied');
    triggerEl.innerHTML =
      '<span style="color: var(--term-red); font-size: 0.75rem; font-weight: 600;">✗</span>';
    const timer = window.setTimeout(() => {
      triggerEl.innerHTML = defaultHtml;
      copyResetTimers.delete(triggerEl);
    }, 2500);
    copyResetTimers.set(triggerEl, timer);
    throw err;
  }
}

function countBy<T>(items: T[], getKeys: (item: T) => string[]): Array<[string, number]> {
  const counts = new Map<string, number>();
  for (const item of items) {
    for (const key of getKeys(item)) {
      if (!key) continue;
      counts.set(key, (counts.get(key) ?? 0) + 1);
    }
  }
  return Array.from(counts.entries()).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
}

function renderFilterControls(): void {
  const ifaceContainer = document.getElementById('ifaceFilters');
  const archSelect = document.getElementById('archSelect') as HTMLSelectElement | null;
  const sectionSelect = document.getElementById('sectionSelect') as HTMLSelectElement | null;
  const tagsDrawer = document.getElementById('tagsDrawer');

  if (ifaceContainer) {
    const ifaceCounts = countBy(indexedPackages, (e) => [e.iface]);
    const preferredOrder = ['gui', 'cli', 'tui'];
    ifaceCounts.sort((a, b) => {
      const ia = preferredOrder.indexOf(a[0]);
      const ib = preferredOrder.indexOf(b[0]);
      if (ia !== -1 && ib !== -1) return ia - ib;
      if (ia !== -1) return -1;
      if (ib !== -1) return 1;
      return b[1] - a[1];
    });

    const buttons = [
      `<button type="button" class="filter-pill" data-filter-iface="all" aria-pressed="true">All <span class="pill-count">${indexedPackages.length}</span></button>`,
      ...ifaceCounts.map(
        ([iface, count]) =>
          `<button type="button" class="filter-pill" data-filter-iface="${escapeHtml(iface)}" aria-pressed="false">${escapeHtml(iface.toUpperCase())} <span class="pill-count">${count}</span></button>`,
      ),
    ];
    ifaceContainer.innerHTML = buttons.join('');
  }

  if (archSelect) {
    const concreteArches = Array.from(
      new Set(
        indexedPackages.flatMap((e) => e.arches).filter((arch) => Boolean(arch) && arch !== 'all'),
      ),
    );
    const archCounts = concreteArches
      .map((arch): [string, number] => [
        arch,
        indexedPackages.filter((e) => e.arches.includes(arch) || e.arches.includes('all')).length,
      ])
      .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
    archSelect.innerHTML = [
      `<option value="all">Arch: All</option>`,
      ...archCounts.map(
        ([arch, count]) =>
          `<option value="${escapeHtml(arch)}">Arch: ${escapeHtml(arch)} (${count})</option>`,
      ),
    ].join('');
  }

  if (sectionSelect) {
    const sectionCounts = countBy(indexedPackages, (e) => (e.lowerSection ? [e.lowerSection] : []));
    sectionSelect.innerHTML = [
      `<option value="all">Section: All</option>`,
      ...sectionCounts.map(
        ([sec, count]) =>
          `<option value="${escapeHtml(sec)}">Section: ${escapeHtml(sec)} (${count})</option>`,
      ),
    ].join('');
    sectionSelect.hidden = sectionCounts.length <= 1;
  }

  if (tagsDrawer) {
    const gameTags = countBy(indexedPackages, (e) =>
      e.tagsLower.filter((t) => t.startsWith('game::')),
    );
    const toolkitTags = countBy(indexedPackages, (e) =>
      e.tagsLower.filter((t) => t.startsWith('uitoolkit::')),
    );
    const langTags = countBy(indexedPackages, (e) =>
      e.tagsLower.filter((t) => t.startsWith('implemented-in::')),
    );

    const renderGroup = (title: string, entries: Array<[string, number]>): string => {
      if (entries.length === 0) return '';
      const pills = entries
        .map(
          ([tag, count]) =>
            `<button type="button" class="filter-pill tag-pill" data-filter-tag="${escapeHtml(tag)}" aria-pressed="false">${escapeHtml(formatTagLabel(tag))} <span class="pill-count">${count}</span></button>`,
        )
        .join('');
      return `
        <div class="tag-group">
          <span class="tag-group-label">${escapeHtml(title)}</span>
          <div class="filter-group">${pills}</div>
        </div>
      `;
    };

    const html = [
      renderGroup('Categories', gameTags),
      renderGroup('Toolkits', toolkitTags),
      renderGroup('Language', langTags),
    ]
      .filter(Boolean)
      .join('');

    tagsDrawer.innerHTML = html;
    const tagsToggle = document.getElementById('tagsToggle');
    if (tagsToggle) {
      tagsToggle.hidden = !html;
    }
  }

  syncControlsState();
}

function syncControlsState(): void {
  const ifaceContainer = document.getElementById('ifaceFilters');
  if (ifaceContainer) {
    for (const btn of ifaceContainer.querySelectorAll<HTMLButtonElement>('[data-filter-iface]')) {
      const active = (btn.dataset.filterIface || 'all').toLowerCase() === state.iface;
      btn.classList.toggle('active', active);
      btn.setAttribute('aria-pressed', String(active));
    }
  }

  const tagsDrawer = document.getElementById('tagsDrawer');
  if (tagsDrawer) {
    tagsDrawer.hidden = !tagsDrawerOpen;
    for (const btn of tagsDrawer.querySelectorAll<HTMLButtonElement>('[data-filter-tag]')) {
      const active = (btn.dataset.filterTag || 'all').toLowerCase() === state.tag;
      btn.classList.toggle('active', active);
      btn.setAttribute('aria-pressed', String(active));
    }
  }

  const tagsToggle = document.getElementById('tagsToggle');
  if (tagsToggle) {
    tagsToggle.setAttribute('aria-expanded', String(tagsDrawerOpen));
    tagsToggle.classList.toggle('active', tagsDrawerOpen || state.tag !== 'all');
    tagsToggle.textContent = state.tag !== 'all' ? 'Tags •' : 'Tags';
  }

  const archSelect = document.getElementById('archSelect') as HTMLSelectElement | null;
  if (archSelect && archSelect.value !== state.arch) archSelect.value = state.arch;

  const sectionSelect = document.getElementById('sectionSelect') as HTMLSelectElement | null;
  if (sectionSelect && sectionSelect.value !== state.section) sectionSelect.value = state.section;

  const sortSelect = document.getElementById('sortSelect') as HTMLSelectElement | null;
  if (sortSelect && sortSelect.value !== state.sort) sortSelect.value = state.sort;

  const searchInput = document.getElementById('searchInput') as HTMLInputElement | null;
  if (searchInput && searchDebounceTimer === undefined && searchInput.value !== state.search) {
    searchInput.value = state.search;
  }

  const searchClear = document.getElementById('searchClear');
  if (searchClear) {
    const currentSearch = searchInput ? searchInput.value : state.search;
    searchClear.hidden = !currentSearch.trim();
  }

  const viewToggle = document.getElementById('viewToggle');
  if (viewToggle) {
    const isList = state.view === 'list';
    viewToggle.classList.toggle('active', isList);
    viewToggle.setAttribute('aria-pressed', String(isList));
    viewToggle.setAttribute('aria-label', isList ? 'Switch to grid view' : 'Switch to list view');
    viewToggle.textContent = isList ? 'Grid' : 'List';
  }

  const grid = document.getElementById('packageGrid');
  if (grid) {
    grid.classList.toggle('view-list', state.view === 'list');
  }

  renderActiveFilters();
}

function renderActiveFilters(): void {
  const container = document.getElementById('activeFilters');
  if (!container) return;

  const chips: string[] = [];
  if (state.search.trim()) {
    chips.push(
      `<button type="button" class="active-chip" data-clear-filter="search">Search: "${escapeHtml(state.search.trim())}" <span aria-hidden="true">×</span></button>`,
    );
  }
  if (state.iface !== 'all') {
    chips.push(
      `<button type="button" class="active-chip" data-clear-filter="iface">${escapeHtml(state.iface.toUpperCase())} <span aria-hidden="true">×</span></button>`,
    );
  }
  if (state.arch !== 'all') {
    chips.push(
      `<button type="button" class="active-chip" data-clear-filter="arch">Arch: ${escapeHtml(state.arch)} <span aria-hidden="true">×</span></button>`,
    );
  }
  if (state.section !== 'all') {
    chips.push(
      `<button type="button" class="active-chip" data-clear-filter="section">Section: ${escapeHtml(state.section)} <span aria-hidden="true">×</span></button>`,
    );
  }
  if (state.tag !== 'all') {
    chips.push(
      `<button type="button" class="active-chip" data-clear-filter="tag">${escapeHtml(formatTagLabel(state.tag))} <span aria-hidden="true">×</span></button>`,
    );
  }

  if (chips.length === 0) {
    container.hidden = true;
    container.innerHTML = '';
    return;
  }

  container.hidden = false;
  container.innerHTML = `
    ${chips.join('')}
    <button type="button" class="clear-all-btn" data-clear-filter="all">Clear all</button>
  `;
}

function syncUrlFromState(): void {
  if (window.location.hash.startsWith('#/pkg/')) return;
  const targetHash = buildFilterHash(state);
  const currentHash = window.location.hash;
  if (targetHash !== currentHash) {
    const newUrl = `${window.location.pathname}${window.location.search}${targetHash}`;
    window.history.replaceState(null, '', newUrl);
  }
}

function renderDependencyTag(depName: string, variant?: 'internal' | 'warning'): string {
  const clean = depName.trim();
  if (clean.includes('|')) {
    return clean
      .split('|')
      .map((part) => renderDependencyTag(part.trim(), variant))
      .join('<span class="dep-or"> | </span>');
  }

  if (variant === 'warning') {
    return `<span class="dep-pill warning" title="Conflict or break package">${escapeHtml(clean)}</span>`;
  }

  const packageName = clean
    .replace(/\s*\(.*\)\s*$/, '')
    .replace(/\s*\[.*\]\s*$/, '')
    .trim();
  const internalMatch = packageByLowerName.get(packageName.toLowerCase());
  if (internalMatch) {
    return `<a href="#/pkg/${encodeURIComponent(internalMatch.name)}" class="dep-pill internal" title="RepoExe internal package">${escapeHtml(clean)}</a>`;
  }
  return `<a href="https://github.com/termux/termux-packages/tree/master/packages/${encodeURIComponent(packageName)}" target="_blank" rel="noopener" class="dep-pill external" title="Official Termux upstream package">${escapeHtml(clean)} <span class="ext-arrow" aria-hidden="true">↗</span></a>`;
}

function renderRelationSection(
  title: string,
  items?: string[],
  variant: 'internal' | 'warning' = 'internal',
): string {
  if (!items || items.length === 0) return '';
  return `
    <div class="relation-block">
      <h4 class="relation-title">${escapeHtml(title)}</h4>
      <div class="deps-container">
        ${items.map((item) => renderDependencyTag(item, variant)).join('')}
      </div>
    </div>
  `;
}

function renderPackageCardHtml(pkg: PackageItem): string {
  const verStr = formatVersionDisplay(pkg);
  const pkgIface = getPackageInterface(pkg);
  const desc = pkg.description || 'RepoExe compiled Termux package';
  const downloads = pkg.total_downloads ?? 0;
  const assets = pkg.assets || [];
  const hasMultiArch = assets.length > 1;
  const arches = getPackageArches(pkg);
  const archList = arches.length > 0 ? arches.join(', ') : pkg.arch || 'aarch64';
  const archSummary = arches.length > 2 ? `${arches.length} arches` : archList;
  const firstAsset = assets[0];
  const defaultArch = firstAsset?.arch || pkg.arch || 'aarch64';
  const sizeStr = firstAsset?.size_formatted || '';

  const downloadActionUrl = hasMultiArch
    ? `#/pkg/${encodeURIComponent(pkg.name)}`
    : firstAsset?.download_url || buildFallbackAssetUrl(pkg, defaultArch);
  const downloadTitle = hasMultiArch
    ? `Select Architecture (${archList})`
    : `Download .deb (${defaultArch}${sizeStr && sizeStr !== 'Release Asset' ? ' - ' + sizeStr : ''})`;
  const downloadAttrs = hasMultiArch ? '' : 'download';

  const sectionBadge = pkg.section
    ? `<button type="button" class="pkg-badge pkg-section-badge pkg-badge-btn" data-quick-section="${escapeHtml(pkg.section.toLowerCase())}" title="Filter by section: ${escapeHtml(pkg.section)}">${escapeHtml(pkg.section)}</button>`
    : '';

  return `
    <article class="pkg-card">
      <div class="pkg-header">
        <div class="pkg-title-row">
          <a href="#/pkg/${encodeURIComponent(pkg.name)}" class="pkg-name-link">
            <span class="pkg-name">${escapeHtml(pkg.name)}</span>
          </a>
          ${verStr ? `<span class="pkg-ver">${escapeHtml(verStr)}</span>` : ''}
        </div>
        <div class="pkg-badges">
          <button type="button" class="pkg-badge iface-${escapeHtml(pkgIface)} pkg-badge-btn" data-quick-iface="${escapeHtml(pkgIface)}" title="Filter by interface: ${escapeHtml(pkgIface.toUpperCase())}">${escapeHtml(pkgIface.toUpperCase())}</button>
          ${sectionBadge}
        </div>
        <p class="pkg-desc">${escapeHtml(desc.split('\n')[0])}</p>
      </div>

      <div class="pkg-install-cmd">
        <code>pkg i ${escapeHtml(pkg.name)}</code>
        <div class="cmd-actions">
          <button type="button" class="copy-mini" data-copy-pkg="${escapeHtml(pkg.name)}" title="Copy install command" aria-label="Copy install command for ${escapeHtml(pkg.name)}">
            <svg aria-hidden="true" viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2">
              <rect x="9" y="9" width="13" height="13" rx="2" ry="2"></rect>
              <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"></path>
            </svg>
          </button>
          <a href="${escapeHtml(downloadActionUrl)}" class="download-mini" title="${escapeHtml(downloadTitle)}" aria-label="${escapeHtml(downloadTitle)} for ${escapeHtml(pkg.name)}" ${downloadAttrs}>
            <svg aria-hidden="true" viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2">
              <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"></path>
              <polyline points="7 10 12 15 17 10"></polyline>
              <line x1="12" y1="15" x2="12" y2="3"></line>
            </svg>
          </a>
        </div>
      </div>

      <div class="pkg-meta">
        <div class="pkg-meta-left">
          <span class="pkg-arch" title="${escapeHtml(archList)}">${escapeHtml(archSummary)}</span>
          ${!hasMultiArch && sizeStr && sizeStr !== 'Release Asset' ? `<span class="pkg-size">${escapeHtml(sizeStr)}</span>` : ''}
        </div>
        <div class="pkg-meta-right">
          <span class="pkg-downloads" title="Total downloads across all architectures">
            <svg aria-hidden="true" viewBox="0 0 24 24" width="11" height="11" fill="none" stroke="currentColor" stroke-width="2">
              <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"></path>
              <polyline points="7 10 12 15 17 10"></polyline>
              <line x1="12" y1="15" x2="12" y2="3"></line>
            </svg>
            ${downloads}
          </span>
          <a href="#/pkg/${encodeURIComponent(pkg.name)}" class="pkg-details-link">Details →</a>
        </div>
      </div>
    </article>
  `;
}

function renderCatalog(resetLimit = true): void {
  const grid = document.getElementById('packageGrid');
  const pkgCount = document.getElementById('pkgCount');
  const loadMoreWrap = document.getElementById('loadMoreWrap');
  const loadMoreBtn = document.getElementById('loadMoreBtn');
  if (!grid) return;

  if (resetLimit) {
    visibleLimit = BATCH_SIZE;
  }

  lastFilteredPackages = filterAndSortPackages(packagesData, {
    search: state.search,
    iface: state.iface,
    arch: state.arch,
    section: state.section,
    tag: state.tag,
    sort: state.sort,
  });

  if (pkgCount) {
    const shown = lastFilteredPackages.length;
    pkgCount.textContent =
      shown === packagesData.length
        ? `${shown} package${shown === 1 ? '' : 's'}`
        : `${shown} / ${packagesData.length}`;
  }

  if (lastFilteredPackages.length === 0) {
    grid.innerHTML = `
      <div class="term-loading">
        <p>No matching packages found${state.search.trim() ? ` for '${escapeHtml(state.search.trim())}'` : ''}.</p>
        <button type="button" class="term-btn" data-clear-filter="all">Clear filters</button>
      </div>
    `;
    if (loadMoreWrap) loadMoreWrap.hidden = true;
    return;
  }

  const slice = lastFilteredPackages.slice(0, visibleLimit);
  grid.innerHTML = slice.map(renderPackageCardHtml).join('');

  if (loadMoreWrap && loadMoreBtn) {
    const remaining = lastFilteredPackages.length - slice.length;
    if (remaining > 0) {
      loadMoreWrap.hidden = false;
      loadMoreBtn.textContent = `Show ${Math.min(remaining, BATCH_SIZE)} more (${remaining} left)`;
    } else {
      loadMoreWrap.hidden = true;
    }
  }
}

function renderDetailPage(pkgName: string): void {
  const detailView = document.getElementById('detailView');
  const catalogView = document.getElementById('catalogView');
  if (!detailView || !catalogView) return;

  const pkg = packageByLowerName.get(pkgName.toLowerCase());
  const backHref = buildFilterHash(state) || '#';

  if (!pkg) {
    document.title = `Not Found • RepoExe`;
    detailView.innerHTML = `
      <div class="term-window detail-card">
        <div class="term-titlebar">
          <div class="term-title">Package Not Found</div>
        </div>
        <div class="term-body">
          <p style="color: var(--term-red); margin-bottom: 1rem;">Package '${escapeHtml(pkgName)}' was not found in RepoExe repository.</p>
          <a href="${escapeHtml(backHref)}" class="term-btn">← Back to Catalog</a>
        </div>
      </div>
    `;
    catalogView.hidden = true;
    detailView.hidden = false;
    window.scrollTo(0, 0);
    return;
  }

  document.title = `${pkg.name} • RepoExe`;

  const verStr = formatVersionDisplay(pkg);
  const pkgIface = getPackageInterface(pkg).toUpperCase();
  const uploadersList = Array.isArray(pkg.uploaders)
    ? pkg.uploaders
    : pkg.uploaders
      ? [pkg.uploaders]
      : [];

  const uploadersHtml =
    uploadersList.length > 0 ? uploadersList.map(formatUser).join(', ') : 'None';

  const defaultArch = pkg.arch || 'aarch64';
  const assets =
    pkg.assets && pkg.assets.length > 0
      ? pkg.assets
      : [
          {
            name: `${pkg.name}_${formatDebianFilenameVersion(pkg)}_${defaultArch}.deb`,
            arch: defaultArch,
            download_url: buildFallbackAssetUrl(pkg, defaultArch),
            size_formatted: 'Release Asset',
          },
        ];

  const depsHtml =
    Array.isArray(pkg.deps) && pkg.deps.length > 0
      ? pkg.deps.map((d: string) => renderDependencyTag(d)).join('')
      : '<span class="text-muted">None</span>';

  const homepageHtml = isSafeHttpUrl(pkg.homepage)
    ? `<a href="${escapeHtml(pkg.homepage)}" target="_blank" rel="noopener" class="term-link">${escapeHtml(pkg.homepage)} ↗</a>`
    : pkg.homepage
      ? escapeHtml(pkg.homepage)
      : 'Not provided';

  const tagsHtml =
    Array.isArray(pkg.tags) && pkg.tags.length > 0
      ? `<div class="deps-container">${pkg.tags
          .map(
            (t) =>
              `<button type="button" class="dep-pill internal tag-jump" data-quick-tag="${escapeHtml(t.toLowerCase())}">${escapeHtml(formatTagLabel(t))}</button>`,
          )
          .join('')}</div>`
      : '';

  detailView.innerHTML = `
    <div class="detail-container">
      <nav class="detail-nav">
        <a href="${escapeHtml(backHref)}" class="back-link">
          <svg aria-hidden="true" viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2">
            <line x1="19" y1="12" x2="5" y2="12"></line>
            <polyline points="12 19 5 12 12 5"></polyline>
          </svg>
          Back to Packages
        </a>
      </nav>

      <section class="term-window detail-card">
        <div class="term-titlebar">
          <div class="term-title">Package Overview</div>
        </div>
        <div class="term-body">
          <div class="detail-header-row">
            <div>
              <h1 class="detail-title" tabindex="-1">${escapeHtml(pkg.name)}</h1>
              ${verStr ? `<span class="detail-version">${escapeHtml(verStr)}</span>` : ''}
            </div>
            <div class="detail-downloads-badge" title="Total downloads across all architectures">
              <svg aria-hidden="true" viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2">
                <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"></path>
                <polyline points="7 10 12 15 17 10"></polyline>
                <line x1="12" y1="15" x2="12" y2="3"></line>
              </svg>
              <span>${pkg.total_downloads ?? 0} downloads</span>
            </div>
          </div>

          <p class="detail-description">${escapeHtml(pkg.description || 'RepoExe compiled Termux package')}</p>

          <div class="detail-section">
            <h3 class="section-title">Install Command</h3>
            <div class="pkg-install-cmd detail-cmd">
              <code>pkg i ${escapeHtml(pkg.name)}</code>
              <button type="button" class="term-btn" data-copy-pkg="${escapeHtml(pkg.name)}" title="Copy install command">
                <svg aria-hidden="true" viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2">
                  <rect x="9" y="9" width="13" height="13" rx="2" ry="2"></rect>
                  <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"></path>
                </svg>
                <span>Copy</span>
              </button>
            </div>
          </div>

          <div class="detail-section">
            <h3 class="section-title">Direct Downloads (.deb from GitHub Releases)</h3>
            <div class="download-buttons-grid">
              ${assets
                .map(
                  (ast) => `
                <a href="${escapeHtml(ast.download_url)}" class="asset-download-btn" download>
                  <div class="asset-btn-content">
                    <div class="asset-btn-header">
                      <span class="asset-arch">${escapeHtml(ast.arch)}</span>
                      ${ast.size_formatted && ast.size_formatted !== 'Release Asset' ? `<span class="asset-size">${escapeHtml(ast.size_formatted)}</span>` : ''}
                    </div>
                    <span class="asset-name">${escapeHtml(ast.name)}</span>
                    <div class="asset-meta-row">
                      <span class="asset-dl-count">
                        <svg aria-hidden="true" viewBox="0 0 24 24" width="11" height="11" fill="none" stroke="currentColor" stroke-width="2">
                          <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"></path>
                          <polyline points="7 10 12 15 17 10"></polyline>
                          <line x1="12" y1="15" x2="12" y2="3"></line>
                        </svg>
                        ${ast.download_count ?? 0} downloads
                      </span>
                    </div>
                  </div>
                  <svg aria-hidden="true" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2">
                    <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"></path>
                    <polyline points="7 10 12 15 17 10"></polyline>
                    <line x1="12" y1="15" x2="12" y2="3"></line>
                  </svg>
                </a>
              `,
                )
                .join('')}
            </div>
          </div>

          <div class="detail-section">
            <h3 class="section-title">Dependencies & Relations</h3>
            <div class="relation-blocks-wrapper">
              <div class="relation-block">
                <h4 class="relation-title">Depends</h4>
                <div class="deps-container">
                  ${depsHtml}
                </div>
              </div>
              ${renderRelationSection('Recommends', pkg.recommends)}
              ${renderRelationSection('Suggests', pkg.suggests)}
              ${renderRelationSection('Conflicts', pkg.conflicts, 'warning')}
              ${renderRelationSection('Breaks', pkg.breaks, 'warning')}
              ${renderRelationSection('Provides', pkg.provides)}
              ${renderRelationSection('Replaces', pkg.replaces)}
            </div>
            <p class="deps-legend">
              <span class="legend-item"><span class="legend-dot internal"></span> RepoExe Package</span>
              <span class="legend-item"><span class="legend-dot external"></span> Upstream Termux Package</span>
            </p>
          </div>

          <div class="detail-section">
            <h3 class="section-title">Package Information</h3>
            <div class="info-grid">
              <div class="info-item">
                <span class="info-label">Homepage:</span>
                <span class="info-val">${homepageHtml}</span>
              </div>
              <div class="info-item">
                <span class="info-label">License:</span>
                <span class="info-val">${escapeHtml(pkg.license || 'Unknown')}</span>
              </div>
              <div class="info-item">
                <span class="info-label">Maintainer:</span>
                <span class="info-val">${formatUser(pkg.maintainer)}</span>
              </div>
              <div class="info-item">
                <span class="info-label">Uploaders:</span>
                <span class="info-val">${uploadersHtml}</span>
              </div>
              <div class="info-item">
                <span class="info-label">Target Architecture:</span>
                <span class="info-val">${escapeHtml(pkg.arch || 'aarch64')}</span>
              </div>
              <div class="info-item">
                <span class="info-label">Component / Interface:</span>
                <span class="info-val">${escapeHtml(pkg.component || 'main')} / ${escapeHtml(pkgIface)}</span>
              </div>
              ${
                pkg.section
                  ? `<div class="info-item">
                <span class="info-label">Section:</span>
                <span class="info-val">${escapeHtml(pkg.section)}</span>
              </div>`
                  : ''
              }
            </div>
          </div>

          ${
            tagsHtml
              ? `<div class="detail-section">
            <h3 class="section-title">Tags</h3>
            ${tagsHtml}
          </div>`
              : ''
          }
        </div>
      </section>
    </div>
  `;

  catalogView.hidden = true;
  detailView.hidden = false;
  window.scrollTo(0, 0);
  detailView.querySelector<HTMLElement>('.detail-title')?.focus();
}

function clearPendingSearch(): void {
  if (searchDebounceTimer !== undefined) {
    window.clearTimeout(searchDebounceTimer);
    searchDebounceTimer = undefined;
  }
}

function applyFilterUpdate(
  patch: Partial<FilterState>,
  navigateToCatalog = false,
  keepLimit = false,
): void {
  const searchInput = document.getElementById('searchInput') as HTMLInputElement | null;
  if (!('search' in patch) && searchDebounceTimer !== undefined && searchInput) {
    clearPendingSearch();
    state = { ...state, search: searchInput.value, ...patch };
  } else {
    state = { ...state, ...patch };
  }
  syncControlsState();

  if (navigateToCatalog && window.location.hash.startsWith('#/pkg/')) {
    const targetHash = buildFilterHash(state);
    wasOnDetailView = false;
    window.scrollTo(0, 0);
    window.location.hash = targetHash || '#';
    return;
  }

  syncUrlFromState();
  renderCatalog(!keepLimit);
}

function handleRoute(): void {
  clearPendingSearch();
  const catalogView = document.getElementById('catalogView');
  const detailView = document.getElementById('detailView');
  if (!catalogView || !detailView) return;

  const pkgName = parsePackageHash(window.location.hash);
  if (pkgName) {
    if (!wasOnDetailView) {
      lastCatalogScrollY = window.scrollY;
    }
    wasOnDetailView = true;
    renderDetailPage(pkgName);
    return;
  }

  const hashFilters = parseFilterHash(window.location.hash);
  state = { ...DEFAULT_FILTER_STATE, view: state.view, ...hashFilters };

  document.title = DEFAULT_TITLE;
  detailView.hidden = true;
  catalogView.hidden = false;
  syncControlsState();
  renderCatalog(!wasOnDetailView);

  if (wasOnDetailView) {
    wasOnDetailView = false;
    window.scrollTo(0, lastCatalogScrollY);
  }

  if (pendingSearchFocus) {
    pendingSearchFocus = false;
    document.getElementById('searchInput')?.focus();
  }
}

function loadSavedView(): ViewMode {
  try {
    return window.localStorage.getItem(VIEW_STORAGE_KEY) === 'list' ? 'list' : 'grid';
  } catch {
    return 'grid';
  }
}

function saveView(view: ViewMode): void {
  try {
    window.localStorage.setItem(VIEW_STORAGE_KEY, view);
  } catch {
    // Ignore storage errors in restricted WebViews
  }
}

async function loadPackages(): Promise<void> {
  const grid = document.getElementById('packageGrid');
  try {
    const response = await fetch('packages.json');
    if (!response.ok) throw new Error('Repository metadata missing');
    const rawData = await response.json();
    packagesData = Array.isArray(rawData) ? rawData : [];
    indexedPackages = packagesData.map(buildIndexedPackage);
    packageByLowerName = new Map(packagesData.map((p) => [p.name.toLowerCase(), p]));
    renderFilterControls();
    handleRoute();
  } catch {
    if (grid) {
      grid.innerHTML = `
        <div class="term-loading">
          <p style="color: var(--term-red);">Failed to load packages.json</p>
          <p style="color: var(--text-muted); font-size: 0.75rem;">Run 'repoexe status' directly in Termux.</p>
        </div>
      `;
    }
  }
}

function initApp(): void {
  state = {
    ...DEFAULT_FILTER_STATE,
    view: loadSavedView(),
    ...parseFilterHash(window.location.hash),
  };

  const copyBtn = document.getElementById('copyBtn');
  if (copyBtn) {
    copyBtn.addEventListener('click', () => {
      const cmd = document.getElementById('installCmd')?.textContent?.trim() || DEFAULT_INSTALL_CMD;
      copyText(cmd, copyBtn).catch(() => {});
    });
  }

  const searchEl = document.getElementById('searchInput') as HTMLInputElement | null;
  const searchClear = document.getElementById('searchClear');

  if (searchEl) {
    searchEl.addEventListener('input', () => {
      if (searchClear) searchClear.hidden = !searchEl.value.trim();
      clearPendingSearch();
      searchDebounceTimer = window.setTimeout(() => {
        searchDebounceTimer = undefined;
        applyFilterUpdate({ search: searchEl.value }, true);
      }, SEARCH_DEBOUNCE_MS);
    });
  }

  if (searchClear && searchEl) {
    searchClear.addEventListener('click', () => {
      clearPendingSearch();
      searchEl.value = '';
      applyFilterUpdate({ search: '' });
      searchEl.focus();
    });
  }

  const archSelect = document.getElementById('archSelect') as HTMLSelectElement | null;
  if (archSelect) {
    archSelect.addEventListener('change', () => {
      applyFilterUpdate({ arch: archSelect.value.toLowerCase() });
    });
  }

  const sectionSelect = document.getElementById('sectionSelect') as HTMLSelectElement | null;
  if (sectionSelect) {
    sectionSelect.addEventListener('change', () => {
      applyFilterUpdate({ section: sectionSelect.value.toLowerCase() });
    });
  }

  const sortSelect = document.getElementById('sortSelect') as HTMLSelectElement | null;
  if (sortSelect) {
    sortSelect.addEventListener('change', () => {
      const val = sortSelect.value;
      const sort: SortMode =
        val === 'downloads' || val === 'name-desc' || val === 'size' ? val : 'name';
      applyFilterUpdate({ sort });
    });
  }

  const tagsToggle = document.getElementById('tagsToggle');
  if (tagsToggle) {
    tagsToggle.addEventListener('click', () => {
      tagsDrawerOpen = !tagsDrawerOpen;
      syncControlsState();
    });
  }

  const viewToggle = document.getElementById('viewToggle');
  if (viewToggle) {
    viewToggle.addEventListener('click', () => {
      const nextView: ViewMode = state.view === 'grid' ? 'list' : 'grid';
      saveView(nextView);
      applyFilterUpdate({ view: nextView }, false, true);
    });
  }

  const loadMoreBtn = document.getElementById('loadMoreBtn');
  if (loadMoreBtn) {
    loadMoreBtn.addEventListener('click', () => {
      visibleLimit += BATCH_SIZE;
      renderCatalog(false);
    });
  }

  const backToTop = document.getElementById('backToTop');
  if (backToTop) {
    backToTop.addEventListener('click', () => {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    });
    window.addEventListener(
      'scroll',
      () => {
        backToTop.hidden = window.scrollY < 420;
      },
      { passive: true },
    );
  }

  window.addEventListener('hashchange', handleRoute);

  document.addEventListener('click', (e) => {
    const target = e.target as HTMLElement | null;
    if (!target) return;

    const ifaceBtn = target.closest<HTMLElement>('[data-filter-iface]');
    if (ifaceBtn) {
      applyFilterUpdate({ iface: (ifaceBtn.dataset.filterIface || 'all').toLowerCase() });
      return;
    }

    const tagBtn = target.closest<HTMLElement>('[data-filter-tag]');
    if (tagBtn) {
      const clicked = (tagBtn.dataset.filterTag || 'all').toLowerCase();
      applyFilterUpdate({ tag: state.tag === clicked ? 'all' : clicked });
      return;
    }

    const quickIface = target.closest<HTMLElement>('[data-quick-iface]');
    if (quickIface) {
      const val = (quickIface.dataset.quickIface || 'all').toLowerCase();
      applyFilterUpdate({ iface: state.iface === val ? 'all' : val }, true);
      return;
    }

    const quickSection = target.closest<HTMLElement>('[data-quick-section]');
    if (quickSection) {
      const val = (quickSection.dataset.quickSection || 'all').toLowerCase();
      applyFilterUpdate({ section: state.section === val ? 'all' : val }, true);
      return;
    }

    const quickTag = target.closest<HTMLElement>('[data-quick-tag]');
    if (quickTag) {
      const val = (quickTag.dataset.quickTag || 'all').toLowerCase();
      tagsDrawerOpen = true;
      applyFilterUpdate({ tag: val }, true);
      return;
    }

    const clearBtn = target.closest<HTMLElement>('[data-clear-filter]');
    if (clearBtn) {
      const which = clearBtn.dataset.clearFilter;
      clearPendingSearch();
      if (which === 'search') applyFilterUpdate({ search: '' });
      else if (which === 'iface') applyFilterUpdate({ iface: 'all' });
      else if (which === 'arch') applyFilterUpdate({ arch: 'all' });
      else if (which === 'section') applyFilterUpdate({ section: 'all' });
      else if (which === 'tag') applyFilterUpdate({ tag: 'all' });
      else {
        applyFilterUpdate({
          search: '',
          iface: 'all',
          arch: 'all',
          section: 'all',
          tag: 'all',
        });
      }
      return;
    }

    const pkgCopyBtn = target.closest<HTMLElement>('[data-copy-pkg]');
    if (pkgCopyBtn) {
      const pkg = pkgCopyBtn.dataset.copyPkg;
      if (pkg) {
        copyText(`pkg i ${pkg}`, pkgCopyBtn).catch(() => {});
      }
    }
  });

  window.addEventListener('keydown', (e: KeyboardEvent) => {
    const isSearchShortcut =
      (e.key === '/' && document.activeElement !== searchEl) ||
      ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k');

    if (isSearchShortcut) {
      e.preventDefault();
      if (window.location.hash.startsWith('#/pkg/')) {
        pendingSearchFocus = true;
        window.location.hash = buildFilterHash(state) || '#';
        return;
      }
      searchEl?.focus();
      return;
    }

    if (e.key === 'Escape' && document.activeElement === searchEl && searchEl) {
      if (searchEl.value) {
        clearPendingSearch();
        searchEl.value = '';
        applyFilterUpdate({ search: '' });
      } else {
        searchEl.blur();
      }
    }
  });

  loadPackages();
}

if (typeof document !== 'undefined' && typeof window !== 'undefined') {
  initApp();
}
