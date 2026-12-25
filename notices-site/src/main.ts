import './styles.css';
import {
  buildGashaRecords,
  formatShortIdolName,
} from './analytics';
import {
  DEFAULT_GATEWAY_URL,
  NOTICE_SYNC_CHANNEL,
  TAB_META,
  getSeriesMeta,
  getTypeMeta,
  type AnnounceCatalogEntry,
  type AnnounceCatalogResponse,
  type AnnounceSearchIndexResponse,
  type AnnounceTabKey,
  type CalendarLayoutKey,
  type EnrichedGashaRecord,
  type GashaScopeKey,
  type GashaSeriesKey,
  type NoticeSyncPong,
  type NoticeSyncProgressState,
  type ViewKey,
} from './types';
import {
  renderAnalyticsView,
  renderCalendarView,
  renderSeriesArchiveView,
} from './views';

const PAGE_SIZE = 60;
const GATEWAY_STORAGE_KEY = 'sczh:noticesSite:gatewayUrl';

interface AppState {
  gatewayUrl: string;
  activeView: ViewKey;
  items: AnnounceCatalogEntry[];
  catalogUpdatedAt: string;
  loadingCatalog: boolean;
  catalogError: string | null;
  searchTexts: Record<string, string>;
  searchIndexLoaded: boolean;
  searchIndexLoading: boolean;
  gashaRecords: EnrichedGashaRecord[];
  gashaRecordMap: Map<string, EnrichedGashaRecord>;
  activeTab: AnnounceTabKey | 'all';
  activeType: string | 'all';
  sortOrder: 'desc' | 'asc';
  query: string;
  visibleLimit: number;
  selectedId: string | null;
  articleHtmlCache: Map<string, string>;
  articleLoading: boolean;
  articleError: string | null;
  // Calendar / Series / Analytics view state
  gashaScope: GashaScopeKey;
  calLayout: CalendarLayoutKey;
  calYear: string;
  calSelectedSeries: Set<GashaSeriesKey>;
  calIdol: string;
  calUnit: string;
  calSortOrder: 'desc' | 'asc';
  activeSeries: GashaSeriesKey;
  seriesSortOrder: 'desc' | 'asc';
  matrixSort: 'unit' | 'total' | 'oldest';
  // Sync state
  bridgeAvailable: boolean;
  bridgeVersion: string;
  gameTabPong: NoticeSyncPong | null;
  syncPanelOpen: boolean;
  syncState: NoticeSyncProgressState | null;
  activeSyncRequestId: string | null;
  toastText: string | null;
}

function readInitialGatewayUrl(): string {
  const qs = new URLSearchParams(location.search).get('gateway');
  if (qs && /^https?:\/\//i.test(qs.trim())) {
    return qs.trim().replace(/\/+$/, '');
  }
  try {
    const saved = localStorage.getItem(GATEWAY_STORAGE_KEY);
    if (saved && /^https?:\/\//i.test(saved.trim())) {
      return saved.trim().replace(/\/+$/, '');
    }
  } catch {
    // Ignore storage restriction
  }
  return DEFAULT_GATEWAY_URL;
}

const state: AppState = {
  gatewayUrl: readInitialGatewayUrl(),
  activeView: 'timeline',
  items: [],
  catalogUpdatedAt: '',
  loadingCatalog: true,
  catalogError: null,
  searchTexts: {},
  searchIndexLoaded: false,
  searchIndexLoading: false,
  gashaRecords: [],
  gashaRecordMap: new Map(),
  activeTab: 'all',
  activeType: 'all',
  sortOrder: 'desc',
  query: '',
  visibleLimit: PAGE_SIZE,
  selectedId: null,
  articleHtmlCache: new Map(),
  articleLoading: false,
  articleError: null,
  gashaScope: 'core',
  calLayout: 'month',
  calYear: 'all',
  calSelectedSeries: new Set(),
  calIdol: 'all',
  calUnit: 'all',
  calSortOrder: 'desc',
  activeSeries: 'casting',
  seriesSortOrder: 'desc',
  matrixSort: 'unit',
  bridgeAvailable: false,
  bridgeVersion: '',
  gameTabPong: null,
  syncPanelOpen: false,
  syncState: null,
  activeSyncRequestId: null,
  toastText: null,
};

function recomputeGashaRecords(): void {
  const list = buildGashaRecords(state.items, state.searchTexts);
  state.gashaRecords = list;
  state.gashaRecordMap = new Map(list.map((r) => [r.item.id, r]));
}

function setView(view: ViewKey, updateHash = true): void {
  state.activeView = view;
  if (updateHash && !state.selectedId) {
    const hash =
      view === 'timeline'
        ? location.pathname + location.search
        : view === 'series'
          ? `#view=series&s=${state.activeSeries}`
          : `#view=${view}`;
    history.replaceState(null, '', hash);
  }
  renderAll();
  window.scrollTo({ top: 0, behavior: 'auto' });
}

function applyViewHashOnLoad(): void {
  const h = location.hash;
  if (!h || h.startsWith('#notice=')) return;
  const params = new URLSearchParams(h.slice(1));
  const v = params.get('view');
  if (v === 'calendar' || v === 'series' || v === 'analytics' || v === 'timeline') {
    state.activeView = v;
  }
  const s = params.get('s');
  if (s) state.activeSeries = s as GashaSeriesKey;
}

let toastTimer: number | null = null;
let searchDebounce: number | null = null;

function showToast(msg: string, ms = 3600): void {
  state.toastText = msg;
  if (toastTimer) window.clearTimeout(toastTimer);
  renderToast();
  toastTimer = window.setTimeout(() => {
    state.toastText = null;
    renderToast();
  }, ms);
}

function escapeHtml(raw: string): string {
  return raw
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function formatJstDateTime(sec: number): string {
  if (!sec || !Number.isFinite(sec)) return '日期未知';
  const d = new Date((sec + 9 * 3600) * 1000);
  const y = d.getUTCFullYear();
  const m = String(d.getUTCMonth() + 1).padStart(2, '0');
  const day = String(d.getUTCDate()).padStart(2, '0');
  const hh = String(d.getUTCHours()).padStart(2, '0');
  const mm = String(d.getUTCMinutes()).padStart(2, '0');
  return `${y}/${m}/${day} ${hh}:${mm}`;
}

function formatJstYearMonth(sec: number): { key: string; label: string } {
  if (!sec || !Number.isFinite(sec)) return { key: 'unknown', label: '日期未知' };
  const d = new Date((sec + 9 * 3600) * 1000);
  const y = d.getUTCFullYear();
  const m = String(d.getUTCMonth() + 1).padStart(2, '0');
  return { key: `${y}-${m}`, label: `${y}年${Number(m)}月` };
}

function formatIsoLocal(iso: string): string {
  if (!iso || iso.startsWith('1970-')) return '未同步';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleString();
}

function sanitizeClientHtml(rawHtml: string): string {
  const parser = new DOMParser();
  const doc = parser.parseFromString(`<div id="__r__">${rawHtml}</div>`, 'text/html');
  const root = doc.getElementById('__r__') ?? doc.body;
  root.querySelectorAll('script, noscript, iframe, object, embed, meta, base').forEach((el) => {
    el.remove();
  });
  root.querySelectorAll('*').forEach((el) => {
    for (const attr of Array.from(el.attributes)) {
      const name = attr.name.toLowerCase();
      const val = attr.value;
      if (name.startsWith('on')) {
        el.removeAttribute(attr.name);
        continue;
      }
      if ((name === 'href' || name === 'src' || name === 'action') && /^\s*javascript:/i.test(val)) {
        el.removeAttribute(attr.name);
      }
    }
    if (el.tagName === 'A') {
      const href = el.getAttribute('href') || '';
      if (/^https?:\/\//i.test(href)) {
        el.setAttribute('target', '_blank');
        el.setAttribute('rel', 'noopener noreferrer');
      }
    }
  });
  return root.innerHTML;
}

function parseKeywords(raw: string): string[] {
  return raw
    .trim()
    .toLowerCase()
    .split(/\s+/)
    .filter(Boolean);
}

function highlightText(text: string, keywords: string[]): string {
  const safe = escapeHtml(text);
  if (keywords.length === 0) return safe;
  const escapedKws = keywords
    .map((k) => k.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'))
    .filter(Boolean);
  if (escapedKws.length === 0) return safe;
  const re = new RegExp(`(${escapedKws.join('|')})`, 'gi');
  return safe.replace(re, '<mark>$1</mark>');
}

function buildMatchedSnippet(item: AnnounceCatalogEntry, keywords: string[]): string {
  const full = state.searchTexts[item.id] || item.excerpt || '';
  if (!full) return '';
  if (keywords.length === 0) return full.slice(0, 140);
  const lower = full.toLowerCase();
  let firstIdx = -1;
  for (const kw of keywords) {
    const idx = lower.indexOf(kw);
    if (idx >= 0 && (firstIdx < 0 || idx < firstIdx)) firstIdx = idx;
  }
  if (firstIdx < 0) return full.slice(0, 140);
  const start = Math.max(0, firstIdx - 36);
  const end = Math.min(full.length, start + 150);
  return `${start > 0 ? '…' : ''}${full.slice(start, end)}${end < full.length ? '…' : ''}`;
}

function getFilteredItems(): AnnounceCatalogEntry[] {
  const keywords = parseKeywords(state.query);
  const list = state.items.filter((item) => {
    if (state.activeTab !== 'all' && !item.tabs.includes(state.activeTab)) {
      return false;
    }
    if (state.activeType !== 'all' && item.announceType !== state.activeType) {
      return false;
    }
    if (keywords.length > 0) {
      const dateText = formatJstDateTime(item.openAt);
      const bodyText = state.searchTexts[item.id] || item.excerpt || '';
      const typeLabel = getTypeMeta(item.announceType).label;
      const haystack = `${item.id} ${item.title} ${dateText} ${typeLabel} ${item.announceType} ${bodyText}`.toLowerCase();
      for (const kw of keywords) {
        if (!haystack.includes(kw)) return false;
      }
    }
    return true;
  });

  if (state.sortOrder === 'asc') {
    return [...list].reverse();
  }
  return list;
}

async function fetchCatalog(bypassCache = false): Promise<number> {
  const prevCount = state.items.length;
  state.loadingCatalog = true;
  state.catalogError = null;
  renderMain();

  try {
    const url = bypassCache
      ? `${state.gatewayUrl}/api/announces/catalog?_=${Date.now()}`
      : `${state.gatewayUrl}/api/announces/catalog`;
    const resp = await fetch(url, {
      cache: bypassCache ? 'no-store' : 'default',
    });
    if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
    const data = (await resp.json()) as AnnounceCatalogResponse;
    state.items = Array.isArray(data.items) ? data.items : [];
    state.catalogUpdatedAt = data.updatedAt || '';
    recomputeGashaRecords();
    state.loadingCatalog = false;
    renderAll();

    // Handle deep link `#notice=<id>`
    syncHashSelection();
    return state.items.length - prevCount;
  } catch (err) {
    state.loadingCatalog = false;
    state.catalogError = err instanceof Error ? err.message : String(err);
    renderAll();
    return 0;
  }
}

async function fetchSearchIndex(bypassCache = false): Promise<void> {
  if (state.searchIndexLoading) return;
  if (state.searchIndexLoaded && !bypassCache) return;
  state.searchIndexLoading = true;
  try {
    const url = bypassCache
      ? `${state.gatewayUrl}/api/announces/search-index?_=${Date.now()}`
      : `${state.gatewayUrl}/api/announces/search-index`;
    const resp = await fetch(url, { cache: bypassCache ? 'no-store' : 'default' });
    if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
    const data = (await resp.json()) as AnnounceSearchIndexResponse;
    if (data && data.texts && typeof data.texts === 'object') {
      state.searchTexts = data.texts;
      state.searchIndexLoaded = true;
      recomputeGashaRecords();
    }
  } catch {
    // Non-fatal: title + excerpt search still works
  } finally {
    state.searchIndexLoading = false;
    if (state.query.trim() || state.activeView !== 'timeline' || state.items.length > 0) {
      renderAll();
    }
  }
}

async function refreshFromR2(): Promise<void> {
  state.articleHtmlCache.clear();
  const delta = await fetchCatalog(true);
  await fetchSearchIndex(true);
  if (state.catalogError) {
    showToast(`刷新 R2 失败：${state.catalogError}`);
  } else {
    const deltaStr = delta > 0 ? `（新增 +${delta} 条）` : '';
    showToast(`R2 已同步：共 ${state.items.length} 条公告${deltaStr}`);
  }
}

async function openArticle(id: string): Promise<void> {
  const item = state.items.find((x) => x.id === id);
  if (!item) return;
  state.selectedId = id;
  state.articleError = null;
  if (location.hash !== `#notice=${id}`) {
    history.replaceState(null, '', `#notice=${id}`);
  }

  const cached = state.articleHtmlCache.get(id);
  if (cached !== undefined) {
    state.articleLoading = false;
    renderModal();
    return;
  }

  state.articleLoading = true;
  renderModal();

  try {
    const encoded = item.htmlPath
      .split('/')
      .map((s) => encodeURIComponent(s))
      .join('/');
    const url = `${state.gatewayUrl}/assets/${encoded}?v=${item.updatedAt || 0}`;
    const resp = await fetch(url);
    if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
    const rawHtml = await resp.text();
    const safeHtml = sanitizeClientHtml(rawHtml);
    state.articleHtmlCache.set(id, safeHtml);
    state.articleLoading = false;
  } catch (err) {
    state.articleLoading = false;
    state.articleError = err instanceof Error ? err.message : String(err);
  }
  renderModal();
}

function closeArticle(): void {
  state.selectedId = null;
  state.articleLoading = false;
  state.articleError = null;
  if (location.hash.startsWith('#notice=')) {
    const restoreHash =
      state.activeView === 'timeline'
        ? location.pathname + location.search
        : state.activeView === 'series'
          ? `#view=series&s=${state.activeSeries}`
          : `#view=${state.activeView}`;
    history.replaceState(null, '', restoreHash);
  }
  renderModal();
}

function syncHashSelection(): void {
  const m = location.hash.match(/^#notice=(\d+)$/);
  if (m && state.items.some((x) => x.id === m[1]) && state.selectedId !== m[1]) {
    void openArticle(m[1]);
    return;
  }
  if (location.hash.startsWith('#view=')) {
    applyViewHashOnLoad();
    renderAll();
  }
}

// --- Cross-tab bridge to ShinyColors-zh-admin.user.js ---
function sendToBridge(kind: 'hello' | 'ping' | 'start' | 'abort', extra: Record<string, unknown> = {}): string {
  const requestId = `req-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
  window.postMessage(
    {
      channel: NOTICE_SYNC_CHANNEL,
      from: 'notice-site',
      kind,
      requestId,
      ...extra,
    },
    '*',
  );
  return requestId;
}

function pingGameTab(): void {
  sendToBridge('hello');
  sendToBridge('ping');
}

function startOfficialSync(mode: 'incremental' | 'full'): void {
  if (!state.bridgeAvailable) {
    state.syncPanelOpen = true;
    renderSyncBanner();
    showToast('未检测到维护者脚本，请先安装最新版 ShinyColors-zh-admin.user.js');
    return;
  }
  state.syncPanelOpen = true;
  const reqId = sendToBridge('start', { mode });
  state.activeSyncRequestId = reqId;
  state.syncState = {
    requestId: reqId,
    status: 'running',
    mode,
    pct: 1,
    label: '已发送指令到游戏页，等待官服响应...',
    logs: [],
    ts: Date.now(),
  };
  renderSyncBanner();
  renderTopbar();
}

function abortOfficialSync(): void {
  sendToBridge('abort');
}

window.addEventListener('message', (ev: MessageEvent) => {
  if (ev.source !== window) return;
  const data = ev.data as {
    channel?: string;
    from?: string;
    kind?: string;
    payload?: unknown;
  } | null;
  if (!data || data.channel !== NOTICE_SYNC_CHANNEL || data.from !== 'admin-script') return;

  if (data.kind === 'bridge-ready') {
    const p = data.payload as { available?: boolean; adminVersion?: string } | null;
    state.bridgeAvailable = Boolean(p?.available);
    state.bridgeVersion = p?.adminVersion || '';
    if (state.bridgeAvailable) {
      sendToBridge('ping');
    }
    renderTopbar();
    renderSyncBanner();
    return;
  }

  if (data.kind === 'pong') {
    state.bridgeAvailable = true;
    state.gameTabPong = data.payload as NoticeSyncPong;
    renderTopbar();
    renderSyncBanner();
    return;
  }

  if (data.kind === 'state') {
    const next = data.payload as NoticeSyncProgressState;
    if (!next || typeof next !== 'object') return;
    if (state.activeSyncRequestId && next.requestId !== state.activeSyncRequestId) {
      // Still accept if user started sync directly from the game tab
      state.activeSyncRequestId = next.requestId;
    }
    const prevStatus = state.syncState?.status;
    state.syncState = next;
    state.syncPanelOpen = true;
    renderSyncBanner();
    renderTopbar();

    if (prevStatus !== 'done' && next.status === 'done') {
      void refreshFromR2();
    } else if (prevStatus !== 'error' && next.status === 'error' && next.error) {
      showToast(`官服同步失败：${next.error}`, 5000);
    }
  }
});

window.addEventListener('focus', () => {
  if (state.bridgeAvailable) sendToBridge('ping');
});

window.addEventListener('hashchange', syncHashSelection);
window.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && state.selectedId) {
    closeArticle();
  }
});

// --- Rendering ---
function ensureRootShell(): void {
  const app = document.getElementById('app');
  if (!app || app.dataset.mounted === '1') return;
  app.dataset.mounted = '1';
  app.innerHTML = `
    <header class="topbar" id="topbar"></header>
    <div id="wide-view-wrap" class="wide-shell" style="display:none">
      <div id="wide-sync-slot"></div>
      <div id="wide-view-root"></div>
    </div>
    <div class="shell" id="timeline-shell">
      <aside class="sidebar" id="sidebar"></aside>
      <main class="main-col">
        <div id="sync-banner-slot"></div>
        <section class="controls-card" id="controls"></section>
        <section id="timeline-root"></section>
      </main>
    </div>
    <div id="modal-slot"></div>
    <div id="toast-slot"></div>
  `;
}

function isGameTabConnected(): boolean {
  if (!state.gameTabPong) return false;
  return Date.now() - state.gameTabPong.ts < 120_000;
}

function syncTopbarHeightVar(): void {
  const tb = document.getElementById('topbar');
  if (!tb) return;
  const h = Math.ceil(tb.getBoundingClientRect().height);
  if (h > 0) {
    document.documentElement.style.setProperty('--topbar-h', `${h}px`);
  }
}

let topbarResizeObserver: ResizeObserver | null = null;

function renderTopbar(): void {
  const el = document.getElementById('topbar');
  if (!el) return;
  const connected = isGameTabConnected();
  const gameReady = connected && state.gameTabPong?.ready;
  const statusText = gameReady
    ? '游戏页已连接'
    : connected
      ? '游戏页加载中'
      : state.bridgeAvailable
        ? '未检测到游戏页'
        : 'R2 公开浏览模式';
  const syncing = state.syncState?.status === 'running';

  const viewNav: ReadonlyArray<{ key: ViewKey; label: string; badge?: string }> = [
    { key: 'timeline', label: '公告列表', badge: state.items.length ? String(state.items.length) : undefined },
    { key: 'calendar', label: '系列日历', badge: '2D' },
    { key: 'series', label: '系列档案', badge: '1D' },
    { key: 'analytics', label: '统计分析' },
  ];

  el.innerHTML = `
    <div class="topbar-inner">
      <div class="brand">
        <img class="brand-icon" src="https://shinycolors.enza.fun/icon_192x192.png" alt="SC" />
        <div>
          <h1 class="brand-title">闪耀色彩 公告归档与卡池日历</h1>
          <p class="brand-sub">保留官方日文原文 · 上中下旬 2D 系列日历 · 统计分析 · 283 Studio R2</p>
        </div>
      </div>
      <div class="topbar-actions">
        <span class="pill-status ${gameReady ? 'online' : ''}" title="${
          state.bridgeAvailable
            ? `维护者脚本 ${state.bridgeVersion || '已就绪'}`
            : '安装维护者脚本并打开游戏页即可在站内一键直采官服新公告'
        }">
          <span class="dot"></span>${escapeHtml(statusText)}
        </span>
        <button type="button" class="btn btn-sm" id="btn-refresh-r2">刷新 R2</button>
        <button type="button" class="btn btn-sm btn-primary" id="btn-open-sync" ${syncing ? 'disabled' : ''}>
          ${syncing ? '同步中...' : '同步官服公告'}
        </button>
        <a class="btn btn-sm" href="../" title="返回 ShinyColors-zh 汉化脚本安装页">汉化主页</a>
      </div>
    </div>
    <nav class="view-nav-bar" aria-label="视图切换">
      <div class="view-nav-inner">
        ${viewNav
          .map(
            (nv) => `
              <button type="button" class="view-nav-btn ${state.activeView === nv.key ? 'active' : ''}" data-view="${nv.key}">
                <span>${escapeHtml(nv.label)}</span>
                ${nv.badge ? `<span class="vn-badge">${escapeHtml(nv.badge)}</span>` : ''}
              </button>
            `,
          )
          .join('')}
        ${
          state.searchIndexLoading
            ? '<span class="nav-index-hint">正在加载全文索引与解析卡池…</span>'
            : state.searchIndexLoaded
              ? `<span class="nav-index-hint ok">全文与卡池已解析（${state.gashaRecords.length} 条卡池公告）</span>`
              : ''
        }
      </div>
    </nav>
  `;

  syncTopbarHeightVar();
  if (!topbarResizeObserver && typeof ResizeObserver === 'function') {
    topbarResizeObserver = new ResizeObserver(() => syncTopbarHeightVar());
    topbarResizeObserver.observe(el);
  }

  el.querySelector('#btn-refresh-r2')?.addEventListener('click', () => {
    void refreshFromR2();
  });
  el.querySelector('#btn-open-sync')?.addEventListener('click', () => {
    state.syncPanelOpen = !state.syncPanelOpen;
    pingGameTab();
    renderSyncBanner();
  });
  el.querySelectorAll<HTMLButtonElement>('[data-view]').forEach((btn) => {
    btn.addEventListener('click', () => {
      setView(btn.dataset.view as ViewKey);
    });
  });
}

function renderSidebar(): void {
  const el = document.getElementById('sidebar');
  if (!el) return;

  const counts: Record<string, number> = { all: state.items.length };
  for (const t of TAB_META) {
    if (t.key !== 'all') {
      counts[t.key] = state.items.filter((x) => x.tabs.includes(t.key as AnnounceTabKey)).length;
    }
  }

  const filtered = getFilteredItems();
  const monthCounts = new Map<string, { label: string; count: number }>();
  for (const item of filtered) {
    const ym = formatJstYearMonth(item.openAt);
    const prev = monthCounts.get(ym.key);
    if (prev) prev.count += 1;
    else monthCounts.set(ym.key, { label: ym.label, count: 1 });
  }

  const tabHtml = TAB_META.map(
    (t) => `
      <button type="button" class="tab-btn ${state.activeTab === t.key ? 'active' : ''}" data-tab="${t.key}">
        <span class="tab-names">
          <span class="tab-jp">${escapeHtml(t.label)}</span>
          <span class="tab-zh">${escapeHtml(t.subLabel)}</span>
        </span>
        <span class="tab-count">${counts[t.key] ?? 0}</span>
      </button>
    `,
  ).join('');

  const monthHtml = Array.from(monthCounts.entries())
    .map(
      ([key, m]) => `
        <button type="button" class="month-link" data-month="${key}">
          <span>${escapeHtml(m.label)}</span>
          <span class="m-cnt">${m.count}</span>
        </button>
      `,
    )
    .join('');

  el.innerHTML = `
    <div class="panel">
      <h2 class="panel-title">官方大类</h2>
      <div class="tab-list">${tabHtml}</div>
    </div>
    <div class="panel month-panel">
      <h2 class="panel-title">按月快速跳转</h2>
      <div class="month-list">
        ${monthHtml || '<div style="font-size:12px;color:#94a3b8;padding:4px 6px;">暂无归档月份</div>'}
      </div>
    </div>
  `;

  el.querySelectorAll<HTMLButtonElement>('[data-tab]').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.activeTab = btn.dataset.tab as AnnounceTabKey | 'all';
      state.visibleLimit = PAGE_SIZE;
      renderAll();
    });
  });

  el.querySelectorAll<HTMLButtonElement>('[data-month]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const targetKey = btn.dataset.month;
      if (!targetKey) return;
      // Ensure month is rendered if beyond current visibleLimit
      const list = getFilteredItems();
      const idx = list.findIndex((x) => formatJstYearMonth(x.openAt).key === targetKey);
      if (idx >= state.visibleLimit) {
        state.visibleLimit = idx + PAGE_SIZE;
        renderMain();
      }
      const heading = document.getElementById(`month-${targetKey}`);
      heading?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    });
  });
}

function renderSyncBanner(): void {
  const slot = document.getElementById(
    state.activeView === 'timeline' ? 'sync-banner-slot' : 'wide-sync-slot',
  );
  const otherSlot = document.getElementById(
    state.activeView === 'timeline' ? 'wide-sync-slot' : 'sync-banner-slot',
  );
  if (otherSlot) otherSlot.innerHTML = '';
  if (!slot) return;
  if (!state.syncPanelOpen && state.syncState?.status !== 'running') {
    slot.innerHTML = '';
    return;
  }

  const connected = isGameTabConnected();
  const pong = state.gameTabPong;
  const st = state.syncState;
  const running = st?.status === 'running';

  const logsHtml = (st?.logs ?? [])
    .slice(-40)
    .map(
      (row) =>
        `<div class="sync-log-row lv-${escapeHtml(row.level)}"><span class="t">[${escapeHtml(row.time)}]</span>${escapeHtml(row.text)}</div>`,
    )
    .join('');

  slot.innerHTML = `
    <div class="sync-banner">
      <div class="sync-banner-head">
        <div>
          <div class="sync-banner-title">官服公告直采同步（R2：${escapeHtml(state.gatewayUrl)}）</div>
          <div style="font-size:12px;color:#94a3b8;margin-top:2px;">
            ${
              connected && pong?.ready
                ? `已通过维护者脚本 v${escapeHtml(pong.adminVersion)} 直连游戏页${pong.hasToken ? ' · ADMIN_TOKEN 已就绪' : ' · 尚未配置 ADMIN_TOKEN'}`
                : state.bridgeAvailable
                  ? '已检测到维护者脚本，但尚未收到已登录游戏页响应。请打开并进入 shinycolors.enza.fun 主页后点「重新检测」。'
                  : '普通访客可点右上角「刷新 R2」拉取最新归档；维护者安装最新版 ShinyColors-zh-admin.user.js 并保持游戏页登录即可在此一键同步。'
            }
          </div>
        </div>
        <div style="display:flex;flex-wrap:wrap;gap:6px;">
          <button type="button" class="btn btn-sm" id="sync-ping">重新检测游戏页</button>
          <button type="button" class="btn btn-sm btn-primary" id="sync-inc" ${running || !connected || !pong?.ready ? 'disabled' : ''}>增量同步最新</button>
          <button type="button" class="btn btn-sm btn-pink" id="sync-full" ${running || !connected || !pong?.ready ? 'disabled' : ''}>全量拉取历史</button>
          ${running ? '<button type="button" class="btn btn-sm btn-danger" id="sync-abort">停止</button>' : ''}
          <button type="button" class="btn btn-sm" id="sync-close">收起</button>
        </div>
      </div>

      ${
        !connected
          ? `<div style="display:flex;flex-wrap:wrap;gap:8px;margin-top:6px;">
              <a class="btn btn-sm" href="https://shinycolors.enza.fun/home" target="_blank" rel="noopener noreferrer">打开游戏主页</a>
              <a class="btn btn-sm" href="../ShinyColors-zh-admin.user.js" target="_blank" rel="noopener noreferrer">安装/更新维护者脚本</a>
            </div>`
          : ''
      }

      ${
        st
          ? `<div style="margin-top:10px;">
              <div style="display:flex;justify-content:space-between;font-size:12px;color:#cbd5e1;">
                <span>${escapeHtml(st.label)}</span>
                <span style="font-weight:700;color:#38bdf8;">${Math.max(0, Math.min(100, Math.round(st.pct)))}%</span>
              </div>
              <div class="sync-track"><div class="sync-fill" style="width:${Math.max(0, Math.min(100, Math.round(st.pct)))}%"></div></div>
              ${
                st.summary
                  ? `<div style="font-size:12px;color:#94a3b8;margin-bottom:8px;">
                      扫描 ${st.summary.discoveredTotal} 条｜新增 +${st.summary.archivedNotices}｜更新 ${st.summary.updatedNotices}｜配图 +${st.summary.uploadedBanners + st.summary.uploadedInlineImages}｜跳过 ${st.summary.skippedNotices}｜失败 ${st.summary.failedNotices}
                    </div>`
                  : ''
              }
              ${logsHtml ? `<div class="sync-logs" id="sync-logs-box">${logsHtml}</div>` : ''}
            </div>`
          : ''
      }
    </div>
  `;

  slot.querySelector('#sync-ping')?.addEventListener('click', () => {
    pingGameTab();
    showToast('正在检测已登录的游戏页...');
  });
  slot.querySelector('#sync-inc')?.addEventListener('click', () => startOfficialSync('incremental'));
  slot.querySelector('#sync-full')?.addEventListener('click', () => {
    if (window.confirm('全量同步会翻完官服全部历史公告页，首次建库可能需要几分钟。确认开始吗？')) {
      startOfficialSync('full');
    }
  });
  slot.querySelector('#sync-abort')?.addEventListener('click', abortOfficialSync);
  slot.querySelector('#sync-close')?.addEventListener('click', () => {
    state.syncPanelOpen = false;
    renderSyncBanner();
  });

  const logsBox = slot.querySelector<HTMLElement>('#sync-logs-box');
  if (logsBox) logsBox.scrollTop = logsBox.scrollHeight;
}

function renderControls(): void {
  const el = document.getElementById('controls');
  if (!el) return;

  // Build available type counts within current tab
  const inTab =
    state.activeTab === 'all'
      ? state.items
      : state.items.filter((x) => x.tabs.includes(state.activeTab as AnnounceTabKey));

  const typeCounts = new Map<string, number>();
  for (const it of inTab) {
    typeCounts.set(it.announceType, (typeCounts.get(it.announceType) ?? 0) + 1);
  }
  const sortedTypes = Array.from(typeCounts.entries()).sort((a, b) => b[1] - a[1]);
  const filtered = getFilteredItems();

  const chipsHtml = [
    `<button type="button" class="type-chip ${state.activeType === 'all' ? 'active' : ''}" data-type="all">全部分类 (${inTab.length})</button>`,
    ...sortedTypes.map(([type, cnt]) => {
      const m = getTypeMeta(type);
      const isActive = state.activeType === type;
      return `<button type="button" class="type-chip ${isActive ? 'active' : ''}" data-type="${escapeHtml(type)}" style="background:${m.bg};color:${m.color};border-color:${m.border};">${escapeHtml(m.label)} (${cnt})</button>`;
    }),
  ].join('');

  el.innerHTML = `
    <div class="search-row">
      <div class="search-wrap">
        <input
          type="search"
          id="search-input"
          class="search-input"
          placeholder="搜索日文标题、正文全文、日期（如 2026/12）、公告 ID 或卡池名…"
          value="${escapeHtml(state.query)}"
        />
        <button type="button" id="search-clear" class="search-clear ${state.query ? 'visible' : ''}" aria-label="清除搜索">×</button>
      </div>
      <button type="button" class="btn" id="btn-sort">
        ${state.sortOrder === 'desc' ? '↓ 最新在前' : '↑ 最早在前'}
      </button>
    </div>
    <div class="chip-row">${chipsHtml}</div>
    <div class="meta-bar">
      <span>当前显示：<strong>${filtered.length}</strong> / 共 ${state.items.length} 条${
        state.searchIndexLoaded
          ? '（已加载全文检索索引）'
          : state.searchIndexLoading
            ? '（正在加载全文检索索引…）'
            : ''
      }</span>
      <span>最近归档更新：${escapeHtml(formatIsoLocal(state.catalogUpdatedAt))}</span>
    </div>
  `;

  const input = el.querySelector<HTMLInputElement>('#search-input');
  const clearBtn = el.querySelector<HTMLButtonElement>('#search-clear');
  input?.addEventListener('input', () => {
    const val = input.value;
    clearBtn?.classList.toggle('visible', Boolean(val));
    if (!state.searchIndexLoaded && !state.searchIndexLoading) {
      void fetchSearchIndex(false);
    }
    if (searchDebounce) window.clearTimeout(searchDebounce);
    searchDebounce = window.setTimeout(() => {
      state.query = val;
      state.visibleLimit = PAGE_SIZE;
      renderSidebar();
      renderMain();
      const countSpan = el.querySelector('.meta-bar strong');
      if (countSpan) countSpan.textContent = String(getFilteredItems().length);
    }, 120);
  });

  clearBtn?.addEventListener('click', () => {
    state.query = '';
    state.visibleLimit = PAGE_SIZE;
    renderAll();
  });

  el.querySelector('#btn-sort')?.addEventListener('click', () => {
    state.sortOrder = state.sortOrder === 'desc' ? 'asc' : 'desc';
    state.visibleLimit = PAGE_SIZE;
    renderAll();
  });

  el.querySelectorAll<HTMLButtonElement>('[data-type]').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.activeType = btn.dataset.type || 'all';
      state.visibleLimit = PAGE_SIZE;
      renderAll();
    });
  });
}

function renderMain(): void {
  const root = document.getElementById('timeline-root');
  if (!root) return;

  if (state.loadingCatalog && state.items.length === 0) {
    root.innerHTML = `<div class="empty-state"><h3>正在从 R2 加载公告目录…</h3><p>${escapeHtml(state.gatewayUrl)}</p></div>`;
    return;
  }

  if (state.catalogError && state.items.length === 0) {
    root.innerHTML = `
      <div class="empty-state">
        <h3>公告目录加载失败</h3>
        <p>${escapeHtml(state.catalogError)}</p>
        <button type="button" class="btn btn-primary" id="retry-cat">重试</button>
      </div>
    `;
    root.querySelector('#retry-cat')?.addEventListener('click', () => void fetchCatalog(true));
    return;
  }

  const filtered = getFilteredItems();
  if (filtered.length === 0) {
    const isEmptyRepo = state.items.length === 0;
    root.innerHTML = `
      <div class="empty-state">
        <h3>${isEmptyRepo ? 'R2 中还没有已归档的公告' : '没有找到匹配的公告'}</h3>
        <p>${
          isEmptyRepo
            ? '点击右上角「同步官服公告」执行首次全量拉取后，所有官方公告将按时间轴排列在这里。'
            : '请尝试修改搜索关键词或调整分类筛选条件。'
        }</p>
        ${
          isEmptyRepo
            ? '<button type="button" class="btn btn-primary" id="empty-open-sync">从官服首次同步</button>'
            : '<button type="button" class="btn" id="empty-reset">重置筛选</button>'
        }
      </div>
    `;
    root.querySelector('#empty-open-sync')?.addEventListener('click', () => {
      state.syncPanelOpen = true;
      pingGameTab();
      renderSyncBanner();
    });
    root.querySelector('#empty-reset')?.addEventListener('click', () => {
      state.activeTab = 'all';
      state.activeType = 'all';
      state.query = '';
      state.visibleLimit = PAGE_SIZE;
      renderAll();
    });
    return;
  }

  const keywords = parseKeywords(state.query);
  const visible = filtered.slice(0, state.visibleLimit);

  // Group by JST Year-Month
  const groups: Array<{ key: string; label: string; items: AnnounceCatalogEntry[] }> = [];
  for (const item of visible) {
    const ym = formatJstYearMonth(item.openAt);
    const last = groups[groups.length - 1];
    if (last && last.key === ym.key) {
      last.items.push(item);
    } else {
      groups.push({ key: ym.key, label: ym.label, items: [item] });
    }
  }

  const groupsHtml = groups
    .map((g) => {
      const cards = g.items
        .map((item) => {
          const tm = getTypeMeta(item.announceType);
          const bannerPath = item.listBannerPath || item.contentBannerPath || item.pickupBannerPath;
          const bannerUrl = bannerPath
            ? `${state.gatewayUrl}/assets/${bannerPath.split('/').map(encodeURIComponent).join('/')}?v=${item.updatedAt || 0}`
            : '';
          const snippet = buildMatchedSnippet(item, keywords);
          const tabBadges = item.tabs
            .filter((t) => t !== 'update')
            .map((t) => {
              const label =
                t === 'topics' ? '热门主题' : t === 'problem' ? '维护·问题' : '内容信息';
              return `<span class="tab-mini">${label}</span>`;
            })
            .join('');

          const gRec = state.gashaRecordMap.get(item.id);
          const sMeta = gRec ? getSeriesMeta(gRec.series) : null;
          const decadeBadge = gRec
            ? `<span class="tab-mini">${gRec.decade === 'early' ? '上旬' : gRec.decade === 'mid' ? '中旬' : '下旬'}</span>`
            : '';
          const seriesBadge =
            gRec && sMeta
              ? `<button type="button" class="series-inline-tag" data-jump-series="${gRec.series}" style="background:${sMeta.bg};color:${sMeta.textColor};border-color:${sMeta.border}" title="点击进入「${escapeHtml(sMeta.label)}」单系列档案">${escapeHtml(sMeta.shortLabel)}</button>`
              : '';
          const idolsBadge =
            gRec && gRec.idols.length > 0
              ? `<span class="tab-mini idol-mini">${escapeHtml(gRec.idols.slice(0, 3).map(formatShortIdolName).join('・'))}${gRec.idols.length > 3 ? ` +${gRec.idols.length - 3}` : ''}</span>`
              : '';
          const durBadge =
            gRec && gRec.durationDays ? `<span class="tab-mini">持续 ${gRec.durationDays} 天</span>` : '';

          return `
            <article class="notice-card ${bannerUrl ? '' : 'no-banner'}" data-notice-id="${escapeHtml(item.id)}" tabindex="0" role="button">
              <div>
                <div class="card-meta">
                  <span class="type-badge" style="background:${tm.bg};color:${tm.color};border-color:${tm.border};">${escapeHtml(tm.label)}</span>
                  ${seriesBadge}
                  <span class="date-str">${escapeHtml(formatJstDateTime(item.openAt))} JST</span>
                  ${decadeBadge}
                  ${durBadge}
                  ${idolsBadge}
                  ${tabBadges}
                  <span class="id-tag">#${escapeHtml(item.id)}</span>
                </div>
                <h3 class="card-title">${highlightText(item.title, keywords)}</h3>
                ${snippet ? `<p class="card-snippet">${highlightText(snippet, keywords)}</p>` : ''}
              </div>
              ${
                bannerUrl
                  ? `<img class="card-banner" src="${escapeHtml(bannerUrl)}" alt="" loading="lazy" />`
                  : ''
              }
            </article>
          `;
        })
        .join('');

      return `
        <section class="month-group" id="month-${escapeHtml(g.key)}">
          <h2 class="month-heading">${escapeHtml(g.label)}（${g.items.length} 条）</h2>
          ${cards}
        </section>
      `;
    })
    .join('');

  const remaining = filtered.length - visible.length;
  const loadMoreHtml =
    remaining > 0
      ? `<div class="load-more-wrap"><button type="button" class="btn" id="btn-load-more">加载更多（剩余 ${remaining} 条）</button></div>`
      : '';

  root.innerHTML = groupsHtml + loadMoreHtml;

  root.querySelectorAll<HTMLButtonElement>('[data-jump-series]').forEach((btn) => {
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      const sk = btn.dataset.jumpSeries as GashaSeriesKey | undefined;
      if (sk) {
        state.activeSeries = sk;
        setView('series');
      }
    });
  });

  root.querySelectorAll<HTMLElement>('[data-notice-id]').forEach((card) => {
    const id = card.dataset.noticeId;
    if (!id) return;
    card.addEventListener('click', () => void openArticle(id));
    card.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        void openArticle(id);
      }
    });
  });

  root.querySelector('#btn-load-more')?.addEventListener('click', () => {
    state.visibleLimit += PAGE_SIZE;
    renderMain();
  });
}

function renderModal(): void {
  const slot = document.getElementById('modal-slot');
  if (!slot) return;

  if (!state.selectedId) {
    slot.innerHTML = '';
    document.body.style.overflow = '';
    return;
  }

  const filtered = getFilteredItems();
  const idx = filtered.findIndex((x) => x.id === state.selectedId);
  const item =
    (idx >= 0 ? filtered[idx] : state.items.find((x) => x.id === state.selectedId)) ?? null;
  if (!item) {
    slot.innerHTML = '';
    return;
  }

  document.body.style.overflow = 'hidden';
  const tm = getTypeMeta(item.announceType);
  const prevItem = idx > 0 ? filtered[idx - 1] : null;
  const nextItem = idx >= 0 && idx < filtered.length - 1 ? filtered[idx + 1] : null;
  const bannerPath = item.pickupBannerPath || item.contentBannerPath || item.listBannerPath;
  const bannerUrl = bannerPath
    ? `${state.gatewayUrl}/assets/${bannerPath.split('/').map(encodeURIComponent).join('/')}?v=${item.updatedAt || 0}`
    : '';
  const cachedHtml = state.articleHtmlCache.get(item.id);

  let bodyInner = '';
  if (state.articleLoading) {
    bodyInner = '<div class="empty-state"><h3>正在加载日文原文…</h3></div>';
  } else if (state.articleError) {
    bodyInner = `<div class="empty-state"><h3>正文加载失败</h3><p>${escapeHtml(state.articleError)}</p></div>`;
  } else {
    bodyInner = `
      ${bannerUrl ? `<img class="modal-banner-preview" src="${escapeHtml(bannerUrl)}" alt="" />` : ''}
      <div class="notice-html-root">${cachedHtml ?? ''}</div>
    `;
  }

  slot.innerHTML = `
    <div class="modal-backdrop" id="modal-backdrop">
      <div class="modal-card" role="dialog" aria-modal="true">
        <div class="modal-head">
          <div style="min-width:0;">
            <div class="card-meta" style="margin-bottom:4px;">
              <span class="type-badge" style="background:${tm.bg};color:${tm.color};border-color:${tm.border};">${escapeHtml(tm.label)}</span>
              <span class="date-str">发布：${escapeHtml(formatJstDateTime(item.openAt))} JST</span>
              ${
                item.updatedAt && item.updatedAt !== item.openAt
                  ? `<span class="date-str">更新：${escapeHtml(formatJstDateTime(item.updatedAt))} JST</span>`
                  : ''
              }
              <span class="id-tag">#${escapeHtml(item.id)}</span>
            </div>
            <h2 class="modal-title">${escapeHtml(item.title)}</h2>
          </div>
          <button type="button" class="btn btn-sm" id="modal-close">关闭</button>
        </div>
        <div class="modal-body">${bodyInner}</div>
        <div class="modal-foot">
          <div style="display:flex;gap:6px;">
            <button type="button" class="btn btn-sm" id="modal-prev" ${prevItem ? '' : 'disabled'}>← 上一条</button>
            <button type="button" class="btn btn-sm" id="modal-next" ${nextItem ? '' : 'disabled'}>下一条 →</button>
          </div>
          <div style="display:flex;gap:6px;">
            <button type="button" class="btn btn-sm" id="modal-copy-link">复制直链</button>
          </div>
        </div>
      </div>
    </div>
  `;

  slot.querySelector('#modal-close')?.addEventListener('click', closeArticle);
  slot.querySelector('#modal-backdrop')?.addEventListener('click', (e) => {
    if (e.target === e.currentTarget) closeArticle();
  });
  slot.querySelector('#modal-prev')?.addEventListener('click', () => {
    if (prevItem) void openArticle(prevItem.id);
  });
  slot.querySelector('#modal-next')?.addEventListener('click', () => {
    if (nextItem) void openArticle(nextItem.id);
  });
  slot.querySelector('#modal-copy-link')?.addEventListener('click', () => {
    const shareUrl = `${location.origin}${location.pathname}${location.search}#notice=${item.id}`;
    void navigator.clipboard?.writeText(shareUrl);
    showToast('已复制该公告的直达链接');
  });
}

function renderToast(): void {
  const slot = document.getElementById('toast-slot');
  if (!slot) return;
  slot.innerHTML = state.toastText ? `<div class="toast">${escapeHtml(state.toastText)}</div>` : '';
}

function renderWideView(): void {
  const wideWrap = document.getElementById('wide-view-wrap');
  const wideRoot = document.getElementById('wide-view-root');
  const timelineShell = document.getElementById('timeline-shell');
  if (!wideWrap || !wideRoot || !timelineShell) return;

  if (state.activeView === 'timeline') {
    wideWrap.style.display = 'none';
    timelineShell.style.display = 'grid';
    return;
  }

  timelineShell.style.display = 'none';
  wideWrap.style.display = 'block';

  if (state.loadingCatalog && state.items.length === 0) {
    wideRoot.innerHTML = `<div class="empty-state"><h3>正在从 R2 加载公告目录…</h3><p>${escapeHtml(state.gatewayUrl)}</p></div>`;
    return;
  }

  if (state.activeView === 'calendar') {
    renderCalendarView(wideRoot, {
      gatewayUrl: state.gatewayUrl,
      allGashaRecords: state.gashaRecords,
      scope: state.gashaScope,
      layout: state.calLayout,
      yearFilter: state.calYear,
      selectedSeries: state.calSelectedSeries,
      idolFilter: state.calIdol,
      unitFilter: state.calUnit,
      sortOrder: state.calSortOrder,
      onScopeChange: (scope) => {
        state.gashaScope = scope;
        renderWideView();
      },
      onLayoutChange: (layout) => {
        state.calLayout = layout;
        renderWideView();
      },
      onYearChange: (year) => {
        state.calYear = year;
        renderWideView();
      },
      onToggleSeries: (series) => {
        if (state.calSelectedSeries.has(series)) state.calSelectedSeries.delete(series);
        else state.calSelectedSeries.add(series);
        renderWideView();
      },
      onSoloSeries: (series) => {
        state.calSelectedSeries.clear();
        if (series) state.calSelectedSeries.add(series);
        renderWideView();
      },
      onIdolChange: (idol) => {
        state.calIdol = idol;
        renderWideView();
      },
      onUnitChange: (unit) => {
        state.calUnit = unit;
        renderWideView();
      },
      onSortToggle: () => {
        state.calSortOrder = state.calSortOrder === 'desc' ? 'asc' : 'desc';
        renderWideView();
      },
      onOpenNotice: (id) => void openArticle(id),
      onJumpToSeries: (series) => {
        state.activeSeries = series;
        setView('series');
      },
    });
    return;
  }

  if (state.activeView === 'series') {
    renderSeriesArchiveView(wideRoot, {
      gatewayUrl: state.gatewayUrl,
      allGashaRecords: state.gashaRecords,
      activeSeries: state.activeSeries,
      sortOrder: state.seriesSortOrder,
      onSelectSeries: (series) => {
        state.activeSeries = series;
        history.replaceState(null, '', `#view=series&s=${series}`);
        renderWideView();
      },
      onSortToggle: () => {
        state.seriesSortOrder = state.seriesSortOrder === 'desc' ? 'asc' : 'desc';
        renderWideView();
      },
      onOpenNotice: (id) => void openArticle(id),
      onFilterCalendar: (series) => {
        state.calSelectedSeries.clear();
        state.calSelectedSeries.add(series);
        state.gashaScope = 'all';
        setView('calendar');
      },
    });
    return;
  }

  renderAnalyticsView(wideRoot, {
    allItems: state.items,
    allGashaRecords: state.gashaRecords,
    scope: state.gashaScope,
    matrixSort: state.matrixSort,
    onScopeChange: (scope) => {
      state.gashaScope = scope;
      renderWideView();
    },
    onMatrixSortChange: (sort) => {
      state.matrixSort = sort;
      renderWideView();
    },
    onJumpToSeries: (series) => {
      state.activeSeries = series;
      setView('series');
    },
    onJumpToIdolCalendar: (idolFullName) => {
      state.calIdol = idolFullName;
      state.calUnit = 'all';
      state.calYear = 'all';
      state.calSelectedSeries.clear();
      state.gashaScope = 'core';
      setView('calendar');
    },
  });
}

function renderAll(): void {
  ensureRootShell();
  renderTopbar();
  renderWideView();
  if (state.activeView === 'timeline') {
    renderSidebar();
    renderControls();
    renderMain();
  }
  renderSyncBanner();
  renderModal();
  renderToast();
}

// --- Bootstrap ---
applyViewHashOnLoad();
ensureRootShell();
renderAll();
pingGameTab();
void fetchCatalog(false).then(() => {
  void fetchSearchIndex(false);
});
