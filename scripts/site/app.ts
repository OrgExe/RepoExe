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
  pacman_assets?: PackageAsset[];
  total_downloads?: number;
}

export type SortMode = 'name' | 'downloads' | 'size';
export type SortDir = 'asc' | 'desc';
export type ViewMode = 'grid' | 'list';

interface DropdownOption {
  value: string;
  label: string;
  count?: number;
}

interface IndexedPackage {
  pkg: PackageItem;
  lowerName: string;
  lowerDesc: string;
  lowerSection: string;
  iface: string;
  arches: string[];
  tagsLower: string[];
  avgSize: number | null;
  searchHaystack: string;
}

interface FilterState {
  search: string;
  iface: string;
  arch: string;
  section: string;
  tag: string;
  sort: SortMode;
  sortDir: SortDir;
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
  sortDir: 'asc',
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
let toastTimer: number | undefined;

const copyResetTimers = new WeakMap<HTMLElement, number>();

export function formatCompactNumber(num: number): string {
  const n = Number.isFinite(num) ? Math.max(0, Math.floor(num)) : 0;
  if (n < 1000) return String(n);
  if (n < 1_000_000) {
    const val = n / 1000;
    return `${val >= 100 ? Math.round(val) : Number(val.toFixed(1))}K`;
  }
  if (n < 1_000_000_000) {
    const val = n / 1_000_000;
    return `${val >= 100 ? Math.round(val) : Number(val.toFixed(1))}M`;
  }
  const val = n / 1_000_000_000;
  return `${val >= 100 ? Math.round(val) : Number(val.toFixed(1))}B`;
}

function formatByteSize(bytes: number): string {
  if (bytes >= 1_048_576) return `${(bytes / 1_048_576).toFixed(1)} MB`;
  if (bytes >= 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  return `${Math.round(bytes)} B`;
}

function showToast(message: string): void {
  const toast = document.getElementById('copyToast');
  if (!toast) return;
  toast.textContent = message;
  toast.hidden = false;
  if (toastTimer !== undefined) {
    window.clearTimeout(toastTimer);
  }
  toastTimer = window.setTimeout(() => {
    toast.hidden = true;
    toastTimer = undefined;
  }, 1800);
}

function getSelectedTags(tagState: string): string[] {
  if (!tagState || tagState === 'all') return [];
  return Array.from(
    new Set(
      tagState
        .split(',')
        .map((t) => t.trim().toLowerCase())
        .filter(Boolean),
    ),
  );
}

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

export function getPackageAverageSize(
  pkg: Pick<PackageItem, 'assets' | 'pacman_assets'>,
): number | null {
  const combined = [...(pkg.assets || []), ...(pkg.pacman_assets || [])];
  if (combined.length === 0) return null;
  let sum = 0;
  let count = 0;
  for (const ast of combined) {
    if (typeof ast.size === 'number' && ast.size > 0) {
      sum += ast.size;
      count += 1;
    }
  }
  return count > 0 ? sum / count : null;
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
    avgSize: getPackageAverageSize(pkg),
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
  if (sort === 'name-desc') {
    out.sort = 'name';
    out.sortDir = 'desc';
  } else if (sort === 'name' || sort === 'downloads' || sort === 'size') {
    out.sort = sort;
  }

  const dir = params.get('dir');
  if (dir === 'asc' || dir === 'desc') {
    out.sortDir = dir;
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
  if (s.sortDir !== 'asc') params.set('dir', s.sortDir);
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
    sortDir?: SortDir;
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
  const dir: SortDir = options.sortDir || (sort === 'downloads' ? 'desc' : 'asc');
  const dirFactor = dir === 'desc' ? -1 : 1;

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
    if (tag !== 'all') {
      const required = getSelectedTags(tag);
      if (required.length > 0 && !required.every((r) => entry.tagsLower.includes(r))) {
        return false;
      }
    }
    if (!search) return true;
    return entry.searchHaystack.includes(search);
  });

  const sorted = [...filtered].sort((a, b) => {
    if (search && sort === 'name') {
      const scoreDiff = scoreSearchMatch(a, search) - scoreSearchMatch(b, search);
      if (scoreDiff !== 0) return scoreDiff;
    }
    if (sort === 'downloads') {
      const diff = (a.pkg.total_downloads ?? 0) - (b.pkg.total_downloads ?? 0);
      return diff !== 0 ? diff * dirFactor : a.lowerName.localeCompare(b.lowerName);
    }
    if (sort === 'size') {
      if (a.avgSize === null && b.avgSize === null) return a.lowerName.localeCompare(b.lowerName);
      if (a.avgSize === null) return 1;
      if (b.avgSize === null) return -1;
      const diff = a.avgSize === b.avgSize ? 0 : a.avgSize - b.avgSize;
      return diff !== 0 ? diff * dirFactor : a.lowerName.localeCompare(b.lowerName);
    }
    return a.lowerName.localeCompare(b.lowerName) * dirFactor;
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
    showToast(`Copied: ${text}`);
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

function renderCustomDropdown(
  container: HTMLElement | null,
  target: 'arch' | 'section' | 'sort',
  prefix: string,
  options: DropdownOption[],
  activeValue: string,
  highlightActive: boolean,
): void {
  if (!container) return;
  const activeOpt = options.find((o) => o.value === activeValue) || options[0];
  const triggerText = activeOpt ? `${prefix}: ${activeOpt.label}` : prefix;
  const menuHtml = options
    .map((opt) => {
      const selected = opt.value === activeValue;
      const countHtml =
        opt.count !== undefined ? `<span class="pill-count">${opt.count}</span>` : '';
      return `<button type="button" role="option" aria-selected="${selected}" class="custom-select-option${selected ? ' selected' : ''}" data-select-target="${target}" data-select-value="${escapeHtml(opt.value)}"><span>${escapeHtml(opt.label)}</span>${countHtml}</button>`;
    })
    .join('');

  container.innerHTML = `
    <button type="button" class="custom-select-trigger${highlightActive ? ' has-value' : ''}" data-dropdown-toggle="${target}" aria-haspopup="listbox" aria-expanded="false">
      <span class="custom-select-label">${escapeHtml(triggerText)}</span>
      <span class="custom-select-chevron" aria-hidden="true">▾</span>
    </button>
    <div class="custom-select-menu" role="listbox" hidden>${menuHtml}</div>
  `;
}

function closeAllDropdowns(except?: HTMLElement | null): void {
  for (const dd of document.querySelectorAll<HTMLElement>('.custom-select.open')) {
    if (except && dd === except) continue;
    dd.classList.remove('open');
    dd.querySelector<HTMLElement>('.custom-select-trigger')?.setAttribute('aria-expanded', 'false');
    const menu = dd.querySelector<HTMLElement>('.custom-select-menu');
    if (menu) menu.hidden = true;
  }
}

function syncCustomDropdown(
  container: HTMLElement | null,
  prefix: string,
  activeValue: string,
  highlightActive: boolean,
): void {
  if (!container) return;
  const options = Array.from(
    container.querySelectorAll<HTMLButtonElement>('.custom-select-option'),
  );
  let selectedLabel = '';
  for (const opt of options) {
    const selected = opt.dataset.selectValue === activeValue;
    opt.classList.toggle('selected', selected);
    opt.setAttribute('aria-selected', String(selected));
    if (selected) {
      selectedLabel = opt.querySelector('span')?.textContent || '';
    }
  }
  const trigger = container.querySelector<HTMLButtonElement>('.custom-select-trigger');
  if (trigger) {
    trigger.classList.toggle('has-value', highlightActive);
    const labelEl = trigger.querySelector('.custom-select-label');
    if (labelEl && selectedLabel) {
      labelEl.textContent = `${prefix}: ${selectedLabel}`;
    }
  }
}

const SORT_OPTIONS: DropdownOption[] = [
  { value: 'name', label: 'Name' },
  { value: 'downloads', label: 'Downloads' },
  { value: 'size', label: 'Avg Size' },
];

function renderFilterControls(): void {
  const ifaceContainer = document.getElementById('ifaceFilters');
  const archDropdown = document.getElementById('archDropdown');
  const sectionDropdown = document.getElementById('sectionDropdown');
  const sortDropdown = document.getElementById('sortDropdown');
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

  if (archDropdown) {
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
    renderCustomDropdown(
      archDropdown,
      'arch',
      'Arch',
      [
        { value: 'all', label: 'All', count: indexedPackages.length },
        ...archCounts.map(([arch, count]) => ({ value: arch, label: arch, count })),
      ],
      state.arch,
      state.arch !== 'all',
    );
  }

  if (sectionDropdown) {
    const sectionCounts = countBy(indexedPackages, (e) => (e.lowerSection ? [e.lowerSection] : []));
    renderCustomDropdown(
      sectionDropdown,
      'section',
      'Section',
      [
        { value: 'all', label: 'All', count: indexedPackages.length },
        ...sectionCounts.map(([sec, count]) => ({ value: sec, label: sec, count })),
      ],
      state.section,
      state.section !== 'all',
    );
    sectionDropdown.hidden = sectionCounts.length <= 1;
  }

  renderCustomDropdown(sortDropdown, 'sort', 'Sort', SORT_OPTIONS, state.sort, false);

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
    const activeTags = getSelectedTags(state.tag);
    for (const btn of tagsDrawer.querySelectorAll<HTMLButtonElement>('[data-filter-tag]')) {
      const active = activeTags.includes((btn.dataset.filterTag || '').toLowerCase());
      btn.classList.toggle('active', active);
      btn.setAttribute('aria-pressed', String(active));
    }
  }

  const tagsToggle = document.getElementById('tagsToggle');
  if (tagsToggle) {
    const activeTagCount = getSelectedTags(state.tag).length;
    tagsToggle.setAttribute('aria-expanded', String(tagsDrawerOpen));
    tagsToggle.classList.toggle('active', tagsDrawerOpen || activeTagCount > 0);
    tagsToggle.textContent = activeTagCount > 0 ? `Tags (${activeTagCount})` : 'Tags';
  }

  syncCustomDropdown(
    document.getElementById('archDropdown'),
    'Arch',
    state.arch,
    state.arch !== 'all',
  );
  syncCustomDropdown(
    document.getElementById('sectionDropdown'),
    'Section',
    state.section,
    state.section !== 'all',
  );
  syncCustomDropdown(document.getElementById('sortDropdown'), 'Sort', state.sort, false);

  const sortDirToggle = document.getElementById('sortDirToggle');
  if (sortDirToggle) {
    const isDesc = state.sortDir === 'desc';
    sortDirToggle.textContent = isDesc ? '↓ Desc' : '↑ Asc';
    sortDirToggle.setAttribute('aria-pressed', String(isDesc));
    sortDirToggle.setAttribute('aria-label', isDesc ? 'Sort descending' : 'Sort ascending');
    sortDirToggle.classList.toggle('active', isDesc);
  }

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
    for (const t of getSelectedTags(state.tag)) {
      chips.push(
        `<button type="button" class="active-chip" data-remove-tag="${escapeHtml(t)}">${escapeHtml(formatTagLabel(t))} <span aria-hidden="true">×</span></button>`,
      );
    }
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

  const tagChipsHtml = (pkg.tags || [])
    .filter((t) => t.startsWith('game::') || t.startsWith('uitoolkit::'))
    .map(
      (t) =>
        `<button type="button" class="card-tag-chip" data-quick-tag="${escapeHtml(t.toLowerCase())}" title="Filter by tag: ${escapeHtml(formatTagLabel(t))}">${escapeHtml(formatTagLabel(t))}</button>`,
    )
    .join('');

  const avgSize = getPackageAverageSize(pkg);
  const sizeBadgeHtml =
    avgSize !== null
      ? `<span class="pkg-size" title="${hasMultiArch ? `Average .deb size across arches (${formatByteSize(avgSize)})` : `Package .deb size (${formatByteSize(avgSize)})`}">${hasMultiArch ? '~' : ''}${escapeHtml(formatByteSize(avgSize))}</span>`
      : !hasMultiArch && sizeStr && sizeStr !== 'Release Asset'
        ? `<span class="pkg-size">${escapeHtml(sizeStr)}</span>`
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
          ${tagChipsHtml}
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
          ${sizeBadgeHtml}
        </div>
        <div class="pkg-meta-right">
          <button type="button" class="pkg-downloads dl-count-btn" data-exact-downloads="${downloads}" data-dl-label="${escapeHtml(pkg.name)}" title="${downloads.toLocaleString()} total downloads (tap for exact count)" aria-label="${downloads.toLocaleString()} downloads for ${escapeHtml(pkg.name)}">
            <svg aria-hidden="true" viewBox="0 0 24 24" width="11" height="11" fill="none" stroke="currentColor" stroke-width="2">
              <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"></path>
              <polyline points="7 10 12 15 17 10"></polyline>
              <line x1="12" y1="15" x2="12" y2="3"></line>
            </svg>
            ${escapeHtml(formatCompactNumber(downloads))}
          </button>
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
    sortDir: state.sortDir,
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
            <button type="button" class="detail-downloads-badge dl-count-btn" data-exact-downloads="${pkg.total_downloads ?? 0}" data-dl-label="${escapeHtml(pkg.name)}" title="${(pkg.total_downloads ?? 0).toLocaleString()} total downloads across all architectures (tap for exact count)">
              <svg aria-hidden="true" viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2">
                <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"></path>
                <polyline points="7 10 12 15 17 10"></polyline>
                <line x1="12" y1="15" x2="12" y2="3"></line>
              </svg>
              <span>${escapeHtml(formatCompactNumber(pkg.total_downloads ?? 0))} downloads</span>
            </button>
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
            <h3 class="section-title">Direct Downloads (GitHub Releases)</h3>
            <div class="download-buttons-grid">
              ${(() => {
                const normArch = (raw: string): string => {
                  const a = (raw || '').toLowerCase();
                  if (a === 'arm64' || a === 'aarch64') return 'aarch64';
                  if (a === 'arm' || a === 'armv7h' || a === 'armv7l' || a === 'armhf')
                    return 'arm';
                  if (a === 'amd64' || a === 'x86_64') return 'x86_64';
                  if (a === 'i386' || a === 'i686') return 'i686';
                  if (a === 'all' || a === 'any') return 'all';
                  return a || 'aarch64';
                };
                const archRank = (a: string): number => {
                  if (a === 'aarch64') return 0;
                  if (a === 'arm') return 1;
                  if (a === 'x86_64') return 2;
                  if (a === 'i686') return 3;
                  if (a === 'all') return 4;
                  return 5;
                };
                const dlIcon = `<svg aria-hidden="true" viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"></path><polyline points="7 10 12 15 17 10"></polyline><line x1="12" y1="15" x2="12" y2="3"></line></svg>`;
                const grouped = new Map<string, { apt: PackageAsset[]; pacman: PackageAsset[] }>();
                for (const ast of assets) {
                  const key = normArch(ast.arch);
                  const entry = grouped.get(key) || { apt: [], pacman: [] };
                  entry.apt.push(ast);
                  grouped.set(key, entry);
                }
                for (const ast of pkg.pacman_assets || []) {
                  const key = normArch(ast.arch);
                  const entry = grouped.get(key) || { apt: [], pacman: [] };
                  entry.pacman.push(ast);
                  grouped.set(key, entry);
                }
                return Array.from(grouped.entries())
                  .sort(([a], [b]) => archRank(a) - archRank(b))
                  .map(([archKey, grp]) => {
                    const totalArchDl = [...grp.apt, ...grp.pacman].reduce(
                      (acc, ast) => acc + (ast.download_count ?? 0),
                      0,
                    );
                    const renderRow = (ast: PackageAsset, kind: 'apt' | 'pac'): string => {
                      const label = kind === 'apt' ? 'APT' : 'PAC';
                      const sizeStr =
                        ast.size_formatted && ast.size_formatted !== 'Release Asset'
                          ? ast.size_formatted
                          : '';
                      const dlCount = ast.download_count ?? 0;
                      return `
                        <a href="${escapeHtml(ast.download_url)}" class="arch-dl-row ${kind}" download>
                          <span class="arch-dl-row-left">
                            <span class="arch-dl-pill ${kind}">${label}</span>
                            <span class="arch-dl-fname" title="${escapeHtml(ast.name)}">${escapeHtml(ast.name)}</span>
                          </span>
                          <span class="arch-dl-row-right">
                            ${sizeStr ? `<span>${escapeHtml(sizeStr)}</span>` : ''}
                            <span class="arch-dl-count-inline">${dlIcon}<span>${dlCount}</span></span>
                          </span>
                        </a>`;
                    };
                    return `
                      <div class="arch-dl-card">
                        <div class="arch-dl-card-top">
                          <span class="asset-arch">${escapeHtml(archKey)}</span>
                          <span class="arch-dl-total">${dlIcon}<span>${totalArchDl.toLocaleString()}</span></span>
                        </div>
                        ${grp.apt.map((ast) => renderRow(ast, 'apt')).join('')}
                        ${grp.pacman.map((ast) => renderRow(ast, 'pac')).join('')}
                      </div>`;
                  })
                  .join('');
              })()}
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
    const repoDlPill = document.getElementById('repoDownloadsPill');
    if (repoDlPill) {
      const totalDl = packagesData.reduce((acc, p) => acc + (p.total_downloads ?? 0), 0);
      repoDlPill.textContent = `${formatCompactNumber(totalDl)} downloads`;
      repoDlPill.dataset.exactDownloads = String(totalDl);
      repoDlPill.dataset.dlLabel = 'Total repository';
      repoDlPill.title = `${totalDl.toLocaleString()} total downloads (tap for exact count)`;
      repoDlPill.hidden = false;
    }
    renderFilterControls();
    handleRoute();
  } catch {
    if (grid) {
      grid.innerHTML = `
        <div class="term-loading">
          <p style="color: var(--term-red);">Failed to load packages.json</p>
          <p style="color: var(--text-muted); font-size: 0.75rem;">Install GUI packages with 'pkg install repoexe-gui' or 'pacman -S repoexe-gui'.</p>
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

  const sortDirToggle = document.getElementById('sortDirToggle');
  if (sortDirToggle) {
    sortDirToggle.addEventListener('click', () => {
      const nextDir: SortDir = state.sortDir === 'asc' ? 'desc' : 'asc';
      applyFilterUpdate({ sortDir: nextDir });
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

    const dropdownToggle = target.closest<HTMLElement>('[data-dropdown-toggle]');
    if (dropdownToggle) {
      const wrapper = dropdownToggle.closest<HTMLElement>('.custom-select');
      if (wrapper) {
        const willOpen = !wrapper.classList.contains('open');
        closeAllDropdowns(willOpen ? wrapper : null);
        wrapper.classList.toggle('open', willOpen);
        dropdownToggle.setAttribute('aria-expanded', String(willOpen));
        const menu = wrapper.querySelector<HTMLElement>('.custom-select-menu');
        if (menu) menu.hidden = !willOpen;
      }
      return;
    }

    const selectOpt = target.closest<HTMLElement>('[data-select-target]');
    if (selectOpt) {
      const which = selectOpt.dataset.selectTarget;
      const val = (selectOpt.dataset.selectValue || 'all').toLowerCase();
      closeAllDropdowns();
      if (which === 'arch') applyFilterUpdate({ arch: val });
      else if (which === 'section') applyFilterUpdate({ section: val });
      else if (which === 'sort') {
        const sort: SortMode = val === 'downloads' || val === 'size' ? val : 'name';
        applyFilterUpdate({ sort });
      }
      return;
    }

    if (!target.closest('.custom-select')) {
      closeAllDropdowns();
    }

    const ifaceBtn = target.closest<HTMLElement>('[data-filter-iface]');
    if (ifaceBtn) {
      applyFilterUpdate({ iface: (ifaceBtn.dataset.filterIface || 'all').toLowerCase() });
      return;
    }

    const tagBtn = target.closest<HTMLElement>('[data-filter-tag]');
    if (tagBtn) {
      const clicked = (tagBtn.dataset.filterTag || '').toLowerCase();
      if (clicked) {
        const current = getSelectedTags(state.tag);
        const next = current.includes(clicked)
          ? current.filter((t) => t !== clicked)
          : [...current, clicked];
        applyFilterUpdate({ tag: next.length > 0 ? next.join(',') : 'all' });
      }
      return;
    }

    const removeTagBtn = target.closest<HTMLElement>('[data-remove-tag]');
    if (removeTagBtn) {
      const rem = (removeTagBtn.dataset.removeTag || '').toLowerCase();
      const next = getSelectedTags(state.tag).filter((t) => t !== rem);
      applyFilterUpdate({ tag: next.length > 0 ? next.join(',') : 'all' });
      return;
    }

    const dlBtn = target.closest<HTMLElement>('[data-exact-downloads]');
    if (dlBtn) {
      const count = Number(dlBtn.dataset.exactDownloads || 0);
      const label = dlBtn.dataset.dlLabel || 'Downloads';
      showToast(`${label}: ${count.toLocaleString()} downloads`);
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
      const val = (quickTag.dataset.quickTag || '').toLowerCase();
      if (val) {
        const current = getSelectedTags(state.tag);
        const next = current.includes(val) ? current.filter((t) => t !== val) : [...current, val];
        tagsDrawerOpen = true;
        applyFilterUpdate({ tag: next.length > 0 ? next.join(',') : 'all' }, true);
      }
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

    if (e.key === 'Escape') {
      const openDropdown = document.querySelector<HTMLElement>('.custom-select.open');
      if (openDropdown) {
        closeAllDropdowns();
        openDropdown.querySelector<HTMLElement>('.custom-select-trigger')?.focus();
        return;
      }
      if (document.activeElement === searchEl && searchEl) {
        if (searchEl.value) {
          clearPendingSearch();
          searchEl.value = '';
          applyFilterUpdate({ search: '' });
        } else {
          searchEl.blur();
        }
      }
    }
  });

  loadPackages();
}

if (typeof document !== 'undefined' && typeof window !== 'undefined') {
  initApp();
}
