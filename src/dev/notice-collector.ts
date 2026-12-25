import { getPageWindow } from '../boot/page-window';
import type { WebpackRequire } from '../boot/capture-require';
import {
  buildOfficialAssetUrl,
  callWithTimeout,
  existsInGatewayR2,
  fetchWithRetryAfter,
  gmRequest,
  readAssetGatewayConfig,
  uploadBinaryToGateway,
  type ApiClientLike,
  type AssetGatewayConfig,
  type AssetMapLike,
  type CollectLogLevel,
} from './asset-collector';

export const ANNOUNCE_TABS = ['topics', 'update', 'problem', 'contents'] as const;
export type AnnounceTabKey = (typeof ANNOUNCE_TABS)[number];

export const ANNOUNCE_UPDATE_TYPES = [
  'update',
  'event',
  'event_notice',
  'gasha',
  'campaign',
  'ticket',
  'ticket_v2',
  'song_info',
  'package',
  'information',
] as const;

export const ANNOUNCE_PROBLEM_TYPES = ['problem', 'maintenance'] as const;

export type NoticeSyncMode = 'incremental' | 'full';

export interface OfficialAnnounceApiItem {
  id: string | number;
  title?: string | null;
  announceType?: string;
  openAt?: number;
  updatedAt?: number;
  displayLabelEndAt?: number;
  shouldShowUpdateLabel?: boolean;
  hasThumbnail?: boolean;
  isPickup?: boolean;
  isContent?: boolean;
  hash?: string;
}

export interface ArchivedAnnounceCatalogEntry {
  id: string;
  title: string;
  announceType: string;
  tabs: AnnounceTabKey[];
  openAt: number;
  updatedAt: number;
  displayLabelEndAt?: number;
  shouldShowUpdateLabel?: boolean;
  hasThumbnail?: boolean;
  isPickup?: boolean;
  isContent?: boolean;
  hash?: string;
  folderPath?: string;
  htmlPath: string;
  listBannerPath?: string;
  pickupBannerPath?: string;
  contentBannerPath?: string;
  excerpt?: string;
  archivedAt?: string;
}

export interface NoticeSyncSummary {
  mode: NoticeSyncMode;
  discoveredTotal: number;
  archivedNotices: number;
  updatedNotices: number;
  skippedNotices: number;
  uploadedBanners: number;
  uploadedInlineImages: number;
  upsertedCatalog: number;
  failedNotices: number;
}

export interface NoticeSyncOptions {
  apiClient: ApiClientLike | null;
  assetMap: AssetMapLike | null;
  requireFn: WebpackRequire | null;
  cfg?: AssetGatewayConfig;
  mode?: NoticeSyncMode;
  maxPagesPerTab?: number;
  signal?: AbortSignal;
  onLog?: (level: CollectLogLevel, text: string) => void;
  onProgress?: (label: string, pct: number) => void;
  onSummaryChange?: (summary: NoticeSyncSummary) => void;
}

const ANNOUNCE_PAGE_LIMIT = 25;
const UPSERT_BATCH_SIZE = 15;
const OFFICIAL_ORIGIN = 'https://shinycolors.enza.fun';

/**
 * Matches ShinyColors app.js module 86663 (`query-string` with `arrayFormat: "none"`):
 * sorted keys, repeated `filter=...` parameters.
 */
export function buildAnnounceListQuery(
  types: readonly string[],
  limit = ANNOUNCE_PAGE_LIMIT,
  offset = 0,
): string {
  const parts: string[] = [];
  for (const t of types) {
    parts.push(`filter=${encodeURIComponent(t)}`);
  }
  parts.push(`limit=${Math.max(1, Math.floor(limit))}`);
  parts.push(`offset=${Math.max(0, Math.floor(offset))}`);
  return parts.join('&');
}

/** Matches module 61643 `createAdminFolderPath("announces", id, hash)` (`ID_DIGIT_NUMBER.announces = 8`). */
export function buildAnnounceFolderPath(id: string | number, hash?: string): string {
  const cleanId = String(id).trim();
  const padded = cleanId.padStart(8, '0');
  const prefix = hash && hash.trim() ? `${hash.trim()}_` : '';
  return `upload/announces/${prefix}${padded}`;
}

function fnv1aHex(input: string, seed: number): string {
  let h = seed >>> 0;
  for (let i = 0; i < input.length; i += 1) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h.toString(16).padStart(8, '0');
}

function guessImageExt(urlStr: string, contentType?: string): string {
  const ct = (contentType || '').toLowerCase();
  if (ct.includes('image/png')) return 'png';
  if (ct.includes('image/jpeg') || ct.includes('image/jpg')) return 'jpg';
  if (ct.includes('image/webp')) return 'webp';
  if (ct.includes('image/gif')) return 'gif';
  if (ct.includes('image/svg')) return 'svg';

  const cleanPath = urlStr.split(/[?#]/)[0] || '';
  const m = cleanPath.match(/\.([a-zA-Z0-9]{2,5})$/);
  const ext = m ? m[1].toLowerCase() : '';
  if (['png', 'jpg', 'jpeg', 'webp', 'gif', 'svg'].includes(ext)) {
    return ext === 'jpeg' ? 'jpg' : ext;
  }
  return 'png';
}

export function deterministicNoticeImageRelPath(resolvedUrl: string, contentType?: string): string {
  const h1 = fnv1aHex(resolvedUrl, 0x811c9dc5);
  const h2 = fnv1aHex(`sc-notice:${resolvedUrl}`, 0x9e3779b1);
  const ext = guessImageExt(resolvedUrl, contentType);
  return `announces/images/${h1}${h2}.${ext}`;
}

function resolveMaybeRelativeUrl(raw: string, baseUrl = `${OFFICIAL_ORIGIN}/`): string | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  if (/^(?:data:|blob:|javascript:|mailto:|tel:|#)/i.test(trimmed)) return null;
  try {
    return new URL(trimmed, baseUrl).href;
  } catch {
    return null;
  }
}

function decodeBasicEntities(text: string): string {
  return text
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, "'");
}

function extractCssUrls(cssText: string): string[] {
  const urls: string[] = [];
  const re = /url\(\s*(['"]?)([^'")]+)\1\s*\)/gi;
  let m: RegExpExecArray | null;
  while ((m = re.exec(cssText)) !== null) {
    if (m[2]) urls.push(m[2].trim());
  }
  return urls;
}

export interface SanitizedNoticeHtmlResult {
  sanitizedHtml: string;
  plainText: string;
  excerpt: string;
  /** Map of raw attribute/CSS value -> resolved absolute URL to download */
  imageRefs: Array<{ raw: string; resolvedUrl: string }>;
}

/**
 * Strips scripts/event handlers from official notice HTML, extracts plain text for search,
 * and collects image references so they can be mirrored to R2.
 */
export function sanitizeAndExtractNoticeHtml(
  rawHtml: string,
  baseUrl = `${OFFICIAL_ORIGIN}/`,
): SanitizedNoticeHtmlResult {
  const imageRefsMap = new Map<string, string>();
  const addRef = (rawVal: string | null | undefined) => {
    if (!rawVal) return;
    const trimmed = rawVal.trim();
    if (!trimmed) return;
    const resolved = resolveMaybeRelativeUrl(trimmed, baseUrl);
    if (resolved) imageRefsMap.set(trimmed, resolved);
  };

  if (typeof DOMParser === 'function') {
    const parser = new DOMParser();
    const doc = parser.parseFromString(`<div id="__sc_notice_root__">${rawHtml}</div>`, 'text/html');
    const root = doc.getElementById('__sc_notice_root__') ?? doc.body;

    // Remove executable/embedded elements
    root.querySelectorAll('script, noscript, iframe, object, embed, meta, base').forEach((el) => {
      el.remove();
    });

    // Clean attributes and collect image refs
    const allEls = root.querySelectorAll('*');
    allEls.forEach((el) => {
      for (const attr of Array.from(el.attributes)) {
        const name = attr.name.toLowerCase();
        const val = attr.value;
        if (name.startsWith('on')) {
          el.removeAttribute(attr.name);
          continue;
        }
        if ((name === 'href' || name === 'src' || name === 'action') && /^\s*javascript:/i.test(val)) {
          el.removeAttribute(attr.name);
          continue;
        }
        if (name === 'style' && val.includes('url(')) {
          for (const u of extractCssUrls(val)) addRef(u);
        }
      }

      if (el.tagName === 'IMG') {
        const src = el.getAttribute('src');
        if (src) addRef(src);
      } else if (el.tagName === 'STYLE' && el.textContent) {
        for (const u of extractCssUrls(el.textContent)) addRef(u);
      }
    });

    // Extract clean plain text without <style> contents
    const clone = root.cloneNode(true) as HTMLElement;
    clone.querySelectorAll('style').forEach((el) => el.remove());
    const plainText = (clone.textContent || '').replace(/\s+/g, ' ').trim();
    const excerpt = plainText.slice(0, 240);
    const sanitizedHtml = root.innerHTML;

    return {
      sanitizedHtml,
      plainText,
      excerpt,
      imageRefs: Array.from(imageRefsMap.entries()).map(([raw, resolvedUrl]) => ({
        raw,
        resolvedUrl,
      })),
    };
  }

  // Fallback path (Node/Vitest without DOMParser)
  let cleaned = rawHtml
    .replace(/<(script|noscript|iframe|object|embed)\b[^>]*>[\s\S]*?<\/\1>/gi, '')
    .replace(/<(meta|base)\b[^>]*\/?>/gi, '')
    .replace(/\s+on[a-z]+\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi, '')
    .replace(/\s+(href|src)\s*=\s*(["'])\s*javascript:[^"']*\2/gi, '');

  const imgRe = /<img\b[^>]*\bsrc\s*=\s*(?:"([^"]+)"|'([^']+)')/gi;
  let im: RegExpExecArray | null;
  while ((im = imgRe.exec(cleaned)) !== null) {
    addRef(im[1] || im[2]);
  }
  for (const u of extractCssUrls(cleaned)) addRef(u);

  const textOnly = decodeBasicEntities(
    cleaned
      .replace(/<style\b[^>]*>[\s\S]*?<\/style>/gi, ' ')
      .replace(/<[^>]+>/g, ' '),
  )
    .replace(/\s+/g, ' ')
    .trim();

  return {
    sanitizedHtml: cleaned,
    plainText: textOnly,
    excerpt: textOnly.slice(0, 240),
    imageRefs: Array.from(imageRefsMap.entries()).map(([raw, resolvedUrl]) => ({
      raw,
      resolvedUrl,
    })),
  };
}

export function rewriteNoticeHtmlImageUrls(
  html: string,
  rawToGatewayUrl: ReadonlyMap<string, string>,
): string {
  if (rawToGatewayUrl.size === 0) return html;
  let out = html;
  // Sort longest first to avoid partial prefix replacements
  const entries = Array.from(rawToGatewayUrl.entries()).sort((a, b) => b[0].length - a[0].length);
  for (const [raw, nextUrl] of entries) {
    if (!raw || raw === nextUrl) continue;
    out = out.split(raw).join(nextUrl);
    // Also handle HTML-escaped &amp; form inside attributes
    if (raw.includes('&')) {
      const escaped = raw.replace(/&/g, '&amp;');
      out = out.split(escaped).join(nextUrl);
    }
  }
  return out;
}

interface ParsedAnnounceApiResponse {
  items: OfficialAnnounceApiItem[];
  totalCount: number | null;
}

function parseAnnounceApiResponse(resp: unknown): ParsedAnnounceApiResponse {
  if (!resp || typeof resp !== 'object') return { items: [], totalCount: null };
  const rec = resp as Record<string, unknown>;
  const rawBody = rec.body;
  const items = Array.isArray(rawBody)
    ? (rawBody as OfficialAnnounceApiItem[])
    : Array.isArray(resp)
      ? (resp as OfficialAnnounceApiItem[])
      : [];

  let totalCount: number | null = null;
  const headers = (rec.headers ?? rec.header) as Record<string, unknown> | undefined;
  if (headers && typeof headers === 'object') {
    for (const [k, v] of Object.entries(headers)) {
      if (k.toLowerCase() === 'x-total-count') {
        const n = Number(v);
        if (Number.isFinite(n) && n >= 0) totalCount = n;
      }
    }
  }
  return { items, totalCount };
}

async function fetchExistingAnnounceCatalog(
  gatewayUrl: string,
  signal?: AbortSignal,
): Promise<Map<string, ArchivedAnnounceCatalogEntry>> {
  const map = new Map<string, ArchivedAnnounceCatalogEntry>();
  try {
    const res = await gmRequest({
      method: 'GET',
      url: `${gatewayUrl}/api/announces/catalog?_=${Date.now()}`,
      headers: { 'Cache-Control': 'no-cache' },
      timeout: 15_000,
      signal,
    });
    if (res.status < 200 || res.status >= 300) return map;
    const parsed = JSON.parse(res.responseText) as { items?: ArchivedAnnounceCatalogEntry[] };
    for (const item of parsed.items ?? []) {
      if (item && typeof item.id === 'string' && item.id) {
        map.set(item.id, item);
      }
    }
  } catch {
    // Non-fatal: treat as empty catalog on first run
  }
  return map;
}

async function upsertAnnounceBatchToGateway(
  cfg: AssetGatewayConfig,
  items: ArchivedAnnounceCatalogEntry[],
  searchTexts: Record<string, string>,
  signal?: AbortSignal,
): Promise<{ added: number; updated: number; totalCount: number }> {
  const res = await gmRequest({
    method: 'POST',
    url: `${cfg.url}/api/announces/upsert`,
    headers: {
      Authorization: `Bearer ${cfg.token}`,
      'Content-Type': 'application/json; charset=utf-8',
    },
    data: JSON.stringify({ items, searchTexts }),
    timeout: 25_000,
    signal,
  });
  if (res.status < 200 || res.status >= 300) {
    throw new Error(`announces/upsert HTTP ${res.status}: ${res.responseText.slice(0, 180)}`);
  }
  const parsed = JSON.parse(res.responseText) as {
    added?: number;
    updated?: number;
    totalCount?: number;
  };
  return {
    added: Number(parsed.added ?? 0),
    updated: Number(parsed.updated ?? 0),
    totalCount: Number(parsed.totalCount ?? 0),
  };
}

async function uploadNoticeHtmlToGateway(
  cfg: AssetGatewayConfig,
  relPath: string,
  html: string,
  signal?: AbortSignal,
): Promise<void> {
  const encoded = relPath.split('/').map(encodeURIComponent).join('/');
  const res = await gmRequest({
    method: 'PUT',
    url: `${cfg.url}/api/upload/${encoded}`,
    headers: {
      Authorization: `Bearer ${cfg.token}`,
      'Content-Type': 'text/html; charset=utf-8',
    },
    data: html,
    timeout: 20_000,
    signal,
  });
  if (res.status < 200 || res.status >= 300) {
    throw new Error(`HTTP ${res.status}: ${res.responseText.slice(0, 140)}`);
  }
}

async function fetchBinaryWithCorsFallback(
  win: Window,
  url: string,
  signal?: AbortSignal,
  onLog?: (level: CollectLogLevel, text: string) => void,
): Promise<{ buffer: ArrayBuffer; contentType: string } | null> {
  // Prefer same-origin browser fetch for shinycolors.enza.fun assets
  if (url.startsWith(OFFICIAL_ORIGIN) || url.startsWith('/')) {
    try {
      const resp = await fetchWithRetryAfter(win, url, 12_000, signal, onLog);
      if (resp && resp.ok) {
        const ct = resp.headers.get('content-type') || 'application/octet-stream';
        if (!ct.toLowerCase().includes('text/html')) {
          const buffer = await resp.arrayBuffer();
          if (buffer.byteLength > 0) return { buffer, contentType: ct };
        }
      }
    } catch {
      // Fall through to gmRequest
    }
  }

  // Fallback to GM_xmlhttpRequest for external CDN image hosts
  try {
    const res = await gmRequest({
      method: 'GET',
      url,
      responseType: 'arraybuffer',
      timeout: 15_000,
      signal,
    });
    if (res.status < 200 || res.status >= 300) return null;
    const rawBuf = res.response;
    if (!(rawBuf instanceof ArrayBuffer) || rawBuf.byteLength === 0) return null;
    const ctMatch = res.responseHeaders.match(/^content-type:\s*(.+)$/im);
    const ct = ctMatch ? ctMatch[1].trim() : 'application/octet-stream';
    if (ct.toLowerCase().includes('text/html')) return null;
    return { buffer: rawBuf, contentType: ct };
  } catch {
    return null;
  }
}

function appendVersionParam(url: string, updatedAt: number): string {
  if (!updatedAt || url.includes('?v=')) return url;
  const sep = url.includes('?') ? '&' : '?';
  return `${url}${sep}v=${updatedAt}`;
}

export async function syncOfficialAnnouncesToGateway(
  opts: NoticeSyncOptions,
): Promise<NoticeSyncSummary> {
  const cfg = opts.cfg ?? readAssetGatewayConfig();
  if (!cfg.token) {
    throw new Error('请先配置自有资源网关 ADMIN_TOKEN');
  }
  if (!opts.apiClient || typeof opts.apiClient.get !== 'function') {
    throw new Error('游戏 API_CLIENT 尚未就绪，请进入游戏主页后再试');
  }

  const mode: NoticeSyncMode = opts.mode ?? 'incremental';
  const maxPagesPerTab = Math.max(1, Math.min(200, opts.maxPagesPerTab ?? 120));
  const win = getPageWindow();
  const log = opts.onLog;
  const emitProgress = (label: string, pct: number) => opts.onProgress?.(label, pct);

  const summary: NoticeSyncSummary = {
    mode,
    discoveredTotal: 0,
    archivedNotices: 0,
    updatedNotices: 0,
    skippedNotices: 0,
    uploadedBanners: 0,
    uploadedInlineImages: 0,
    upsertedCatalog: 0,
    failedNotices: 0,
  };
  const notifySummary = () => opts.onSummaryChange?.({ ...summary });

  emitProgress('读取 R2 已有公告目录...', 2);
  log?.('info', `开始只读采集游戏内公告（模式：${mode === 'full' ? '全量历史' : '增量更新'}｜网关：${cfg.url}）`);

  const existingMap = await fetchExistingAnnounceCatalog(cfg.url, opts.signal);
  log?.('info', `R2 已有归档公告 ${existingMap.size} 条`);

  interface MergedOfficialRecord {
    item: OfficialAnnounceApiItem;
    tabs: Set<AnnounceTabKey>;
  }
  const discovered = new Map<string, MergedOfficialRecord>();

  const recordItems = (items: OfficialAnnounceApiItem[], tab: AnnounceTabKey) => {
    for (const raw of items) {
      if (!raw || raw.id === undefined || raw.id === null) continue;
      if (raw.announceType === 'personal') continue;
      const id = String(raw.id).trim();
      if (!/^\d{1,12}$/.test(id)) continue;
      const prev = discovered.get(id);
      if (!prev) {
        discovered.set(id, { item: raw, tabs: new Set([tab]) });
      } else {
        prev.tabs.add(tab);
        if (Number(raw.updatedAt ?? 0) >= Number(prev.item.updatedAt ?? 0)) {
          prev.item = { ...prev.item, ...raw };
        }
      }
    }
  };

  // 1. Fetch single-shot tabs: topics & contents
  const singleTabs: Array<{ tab: AnnounceTabKey; path: string; label: string }> = [
    { tab: 'topics', path: 'announces/topics', label: '主题 (topics)' },
    { tab: 'contents', path: 'announces/contents', label: '内容信息 (contents)' },
  ];

  for (let i = 0; i < singleTabs.length; i += 1) {
    if (opts.signal?.aborted) break;
    const t = singleTabs[i];
    emitProgress(`拉取 ${t.label}...`, 4 + i * 3);
    try {
      const resp = await callWithTimeout(opts.apiClient.get(t.path), 12_000);
      const parsed = parseAnnounceApiResponse(resp);
      recordItems(parsed.items, t.tab);
      log?.('info', `${t.label}：获取 ${parsed.items.length} 条`);
    } catch (err) {
      log?.('warn', `${t.label} 获取失败：${err instanceof Error ? err.message : String(err)}`);
    }
  }

  // 2. Fetch paginated tabs: update (all) & problem (maintenance/bug)
  const pagedTabs: Array<{
    tab: AnnounceTabKey;
    types: readonly string[];
    label: string;
    pctBase: number;
    pctSpan: number;
  }> = [
    {
      tab: 'update',
      types: ANNOUNCE_UPDATE_TYPES,
      label: '全部 (update)',
      pctBase: 10,
      pctSpan: 12,
    },
    {
      tab: 'problem',
      types: ANNOUNCE_PROBLEM_TYPES,
      label: '维护·问题 (problem)',
      pctBase: 22,
      pctSpan: 6,
    },
  ];

  for (const pt of pagedTabs) {
    if (opts.signal?.aborted) break;
    let offset = 0;
    let totalCount: number | null = null;
    let pageNum = 0;
    let tabFetched = 0;

    while (pageNum < maxPagesPerTab && !opts.signal?.aborted) {
      pageNum += 1;
      const qs = buildAnnounceListQuery(pt.types, ANNOUNCE_PAGE_LIMIT, offset);
      const pct =
        totalCount && totalCount > 0
          ? pt.pctBase + Math.min(pt.pctSpan, Math.round((offset / totalCount) * pt.pctSpan))
          : pt.pctBase + Math.min(pt.pctSpan, pageNum);
      emitProgress(
        `拉取 ${pt.label} 第 ${pageNum} 页${totalCount ? ` (共 ${totalCount} 条)` : ''}...`,
        pct,
      );

      let parsed: ParsedAnnounceApiResponse;
      try {
        const resp = await callWithTimeout(opts.apiClient.get(`announces?${qs}`), 12_000);
        parsed = parseAnnounceApiResponse(resp);
      } catch (err) {
        log?.('warn', `${pt.label} 第 ${pageNum} 页拉取异常：${err instanceof Error ? err.message : String(err)}`);
        break;
      }

      if (parsed.totalCount !== null) totalCount = parsed.totalCount;
      if (parsed.items.length === 0) break;

      recordItems(parsed.items, pt.tab);
      tabFetched += parsed.items.length;

      // Incremental early-stop: when every item on this page is already archived with same/newer updatedAt & tab
      if (mode === 'incremental' && existingMap.size > 0) {
        const allCovered = parsed.items.every((it) => {
          if (it.announceType === 'personal') return true;
          const id = String(it.id).trim();
          const ex = existingMap.get(id);
          if (!ex) return false;
          const itemUpd = Math.floor(Number(it.updatedAt ?? it.openAt ?? 0));
          return ex.updatedAt >= itemUpd && ex.tabs.includes(pt.tab);
        });
        if (allCovered) {
          log?.('info', `${pt.label} 第 ${pageNum} 页均已归档且无更新，增量提前结束（已扫 ${tabFetched} / ${totalCount ?? '?'} 条）`);
          break;
        }
      }

      offset += parsed.items.length;
      if (parsed.items.length < ANNOUNCE_PAGE_LIMIT) break;
      if (totalCount !== null && offset >= totalCount) break;
    }

    log?.(
      'info',
      `${pt.label} 列表扫描完成：本轮拉取 ${tabFetched} 条${totalCount !== null ? `（官服总计 ${totalCount} 条）` : ''}`,
    );
  }

  // Sort newest first so latest announcements get archived first
  const ordered = Array.from(discovered.entries()).sort((a, b) => {
    const oa = Number(a[1].item.openAt ?? 0);
    const ob = Number(b[1].item.openAt ?? 0);
    if (ob !== oa) return ob - oa;
    return Number(b[0]) - Number(a[0]);
  });

  summary.discoveredTotal = ordered.length;
  notifySummary();

  if (ordered.length === 0) {
    log?.('warn', '未从官服拉取到任何公告条目，请确认已在游戏主页登录。');
    return summary;
  }

  // 3. Archive HTML, banners, inline images, and search text in batches
  const pendingCatalog: ArchivedAnnounceCatalogEntry[] = [];
  const pendingSearch: Record<string, string> = {};
  const mirroredImageUrlCache = new Map<string, string>(); // resolvedUrl -> public R2 URL

  const flushBatch = async (force = false) => {
    if (pendingCatalog.length === 0) return;
    if (!force && pendingCatalog.length < UPSERT_BATCH_SIZE) return;
    const batchItems = pendingCatalog.splice(0, pendingCatalog.length);
    const batchSearch = { ...pendingSearch };
    for (const k of Object.keys(pendingSearch)) delete pendingSearch[k];
    const up = await upsertAnnounceBatchToGateway(cfg, batchItems, batchSearch, opts.signal);
    summary.upsertedCatalog += up.added + up.updated;
    notifySummary();
    log?.(
      'ok',
      `已同步公告目录到 R2：+${up.added} 新增 / ${up.updated} 更新（R2 总计 ${up.totalCount} 条）`,
    );
  };

  for (let i = 0; i < ordered.length; i += 1) {
    if (opts.signal?.aborted) break;
    const [id, { item, tabs }] = ordered[i];
    const tabList = ANNOUNCE_TABS.filter((t) => tabs.has(t));
    const openAt = Math.floor(Number(item.openAt ?? 0));
    const updatedAt = Math.floor(Number(item.updatedAt ?? openAt));
    const existing = existingMap.get(id);
    const title = (item.title || '').trim() || existing?.title || `お知らせ #${id}`;
    const announceType = (item.announceType || existing?.announceType || 'information').trim();
    const folderPath = buildAnnounceFolderPath(id, item.hash || existing?.hash);
    const htmlRelPath = `announces/items/${id}/index.html`;

    const tabsAdded = tabList.some((t) => !existing?.tabs.includes(t));
    const contentUpToDate = Boolean(existing && existing.updatedAt >= updatedAt && existing.htmlPath);

    const pct = 30 + Math.round(((i + 1) / ordered.length) * 68);

    if (contentUpToDate) {
      if (tabsAdded && existing) {
        pendingCatalog.push({
          ...existing,
          tabs: ANNOUNCE_TABS.filter((t) => existing.tabs.includes(t) || tabList.includes(t)),
        });
        await flushBatch(false);
      } else {
        summary.skippedNotices += 1;
        notifySummary();
      }
      continue;
    }

    emitProgress(`[${i + 1}/${ordered.length}] 归档 #${id} ${title.slice(0, 26)}`, pct);

    try {
      // 3a. Archive banners (listBanner / pickupBanner / contentBanner)
      const bannerFlags: Array<{
        enabled: boolean;
        file: string;
        field: 'listBannerPath' | 'pickupBannerPath' | 'contentBannerPath';
      }> = [
        { enabled: Boolean(item.hasThumbnail), file: 'listBanner.png', field: 'listBannerPath' },
        { enabled: Boolean(item.isPickup), file: 'pickupBanner.png', field: 'pickupBannerPath' },
        { enabled: Boolean(item.isContent), file: 'contentBanner.png', field: 'contentBannerPath' },
      ];

      const archivedBanners: Partial<
        Record<'listBannerPath' | 'pickupBannerPath' | 'contentBannerPath', string>
      > = {};

      for (const bf of bannerFlags) {
        if (!bf.enabled || opts.signal?.aborted) continue;
        const rel = `announces/items/${id}/${bf.file}`;
        // Skip re-upload if banner already in R2 and notice was not updated
        if (existing?.[bf.field] === rel && existing.updatedAt >= updatedAt) {
          archivedBanners[bf.field] = rel;
          continue;
        }
        const officialUrl = buildOfficialAssetUrl(
          opts.assetMap,
          opts.requireFn,
          `${folderPath}/${bf.file}`,
          '',
        );
        if (!officialUrl) continue;
        const bin = await fetchBinaryWithCorsFallback(
          win,
          appendVersionParam(officialUrl, updatedAt),
          opts.signal,
          log,
        );
        if (bin) {
          await uploadBinaryToGateway(cfg, rel, bin.buffer, bin.contentType || 'image/png', opts.signal);
          archivedBanners[bf.field] = rel;
          summary.uploadedBanners += 1;
        }
      }

      // 3b. Fetch & sanitize plaintext index.html
      const htmlOfficialUrl = buildOfficialAssetUrl(
        opts.assetMap,
        opts.requireFn,
        `${folderPath}/index.html`,
        '',
      );
      if (!htmlOfficialUrl) {
        throw new Error('无法构造加密 index.html 路径（encryptPath 未就绪）');
      }
      const htmlResp = await fetchWithRetryAfter(
        win,
        appendVersionParam(htmlOfficialUrl, updatedAt),
        12_000,
        opts.signal,
        log,
      );
      if (!htmlResp || !htmlResp.ok) {
        throw new Error(`正文 HTML 拉取失败 (HTTP ${htmlResp?.status ?? 'ERR'})`);
      }
      const rawHtml = await htmlResp.text();
      const parsedHtml = sanitizeAndExtractNoticeHtml(rawHtml, `${OFFICIAL_ORIGIN}/`);

      // 3c. Mirror inline images inside HTML to R2
      const rawToGatewayUrl = new Map<string, string>();
      for (const ref of parsedHtml.imageRefs) {
        if (opts.signal?.aborted) break;
        const cachedPublicUrl = mirroredImageUrlCache.get(ref.resolvedUrl);
        if (cachedPublicUrl) {
          rawToGatewayUrl.set(ref.raw, cachedPublicUrl);
          continue;
        }
        const guessedRel = deterministicNoticeImageRelPath(ref.resolvedUrl);
        const already = await existsInGatewayR2(cfg.url, guessedRel, opts.signal);
        if (already) {
          const pubUrl = `${cfg.url}/assets/${guessedRel}`;
          mirroredImageUrlCache.set(ref.resolvedUrl, pubUrl);
          rawToGatewayUrl.set(ref.raw, pubUrl);
          continue;
        }
        const imgBin = await fetchBinaryWithCorsFallback(win, ref.resolvedUrl, opts.signal, log);
        if (!imgBin) continue;
        const finalRel = deterministicNoticeImageRelPath(ref.resolvedUrl, imgBin.contentType);
        if (finalRel === guessedRel || !(await existsInGatewayR2(cfg.url, finalRel, opts.signal))) {
          await uploadBinaryToGateway(cfg, finalRel, imgBin.buffer, imgBin.contentType, opts.signal);
          summary.uploadedInlineImages += 1;
        }
        const pubUrl = `${cfg.url}/assets/${finalRel}`;
        mirroredImageUrlCache.set(ref.resolvedUrl, pubUrl);
        rawToGatewayUrl.set(ref.raw, pubUrl);
      }

      const finalHtml = rewriteNoticeHtmlImageUrls(parsedHtml.sanitizedHtml, rawToGatewayUrl);
      await uploadNoticeHtmlToGateway(cfg, htmlRelPath, finalHtml, opts.signal);

      const mergedTabs = ANNOUNCE_TABS.filter(
        (t) => tabList.includes(t) || Boolean(existing?.tabs.includes(t)),
      );
      const entry: ArchivedAnnounceCatalogEntry = {
        id,
        title,
        announceType,
        tabs: mergedTabs,
        openAt,
        updatedAt,
        displayLabelEndAt: item.displayLabelEndAt ? Math.floor(Number(item.displayLabelEndAt)) : undefined,
        shouldShowUpdateLabel: typeof item.shouldShowUpdateLabel === 'boolean' ? item.shouldShowUpdateLabel : undefined,
        hasThumbnail: Boolean(item.hasThumbnail),
        isPickup: Boolean(item.isPickup),
        isContent: Boolean(item.isContent),
        hash: item.hash || existing?.hash,
        folderPath,
        htmlPath: htmlRelPath,
        listBannerPath: archivedBanners.listBannerPath ?? existing?.listBannerPath,
        pickupBannerPath: archivedBanners.pickupBannerPath ?? existing?.pickupBannerPath,
        contentBannerPath: archivedBanners.contentBannerPath ?? existing?.contentBannerPath,
        excerpt: parsedHtml.excerpt,
        archivedAt: new Date().toISOString(),
      };

      pendingCatalog.push(entry);
      if (parsedHtml.plainText) {
        pendingSearch[id] = parsedHtml.plainText;
      }

      if (existing) summary.updatedNotices += 1;
      else summary.archivedNotices += 1;
      notifySummary();

      await flushBatch(false);
    } catch (err) {
      summary.failedNotices += 1;
      notifySummary();
      log?.('warn', `公告 #${id} 归档失败：${err instanceof Error ? err.message : String(err)}`);
    }
  }

  if (!opts.signal?.aborted) {
    await flushBatch(true);
    emitProgress('公告同步完成！', 100);
  } else if (pendingCatalog.length > 0) {
    // Save whatever completed before abort
    try {
      await flushBatch(true);
    } catch {
      // Ignore abort flush failure
    }
  }

  return summary;
}
