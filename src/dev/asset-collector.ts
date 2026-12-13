import { getPageWindow } from '../boot/page-window';
import type { WebpackRequire } from '../boot/capture-require';
import type { CapturedStorySnapshot } from './story-editor';

export const ASSET_GATEWAY_URL_KEY = 'sczh:assetGatewayUrl';
export const ASSET_GATEWAY_TOKEN_KEY = 'sczh:assetGatewayToken';
export const DEFAULT_ASSET_GATEWAY_URL = 'https://assets.283-studio.org';
const DATASITE_API_ROOT = 'https://api.shinycolors.moe';

export interface AssetGatewayConfig {
  url: string;
  token: string;
}

export interface OfficialCardSyncSummary {
  checkedCards: number;
  uploadedImages: number;
  skippedImages: number;
  uploadedStories: number;
  skippedStories: number;
  upsertedCatalogEntries: number;
  failedCards: number;
}

export interface OfficialStoryBatchSummary {
  checked: number;
  uploaded: number;
  skipped: number;
  failed: number;
}

export type RawScenarioLoader = (rawPath: string) => Promise<unknown>;

interface RecentCardItem {
  enzaId?: string;
  idolId?: number;
  cardName?: string;
  cardUuid?: string;
  cardType?: string;
  cardHash?: string;
  releaseDate?: string;
}

interface CardEventItem {
  eventId?: string | number;
  eventTitle?: string;
  eventName?: string;
}

interface AssetMapLike {
  getUrls?: () => unknown[];
  getQueryString?: (urlOrPath: string) => string;
}

export interface ScenarioModuleLike {
  load?: (rawPath: string, ...rest: unknown[]) => Promise<unknown>;
  _handleError?: (...args: unknown[]) => unknown;
  decryptResource?: (data: unknown) => unknown;
}

interface PrimEnvLike {
  ASSET_ROOT?: string;
  ENABLE_CRYPTO?: boolean;
}

export function readAssetGatewayConfig(): AssetGatewayConfig {
  try {
    const url = (localStorage.getItem(ASSET_GATEWAY_URL_KEY) || DEFAULT_ASSET_GATEWAY_URL)
      .trim()
      .replace(/\/+$/, '');
    const token = (localStorage.getItem(ASSET_GATEWAY_TOKEN_KEY) || '').trim();
    return { url: url || DEFAULT_ASSET_GATEWAY_URL, token };
  } catch {
    return { url: DEFAULT_ASSET_GATEWAY_URL, token: '' };
  }
}

export function writeAssetGatewayConfig(cfg: Partial<AssetGatewayConfig>): AssetGatewayConfig {
  const current = readAssetGatewayConfig();
  const nextUrl = (cfg.url !== undefined ? cfg.url : current.url).trim().replace(/\/+$/, '') || DEFAULT_ASSET_GATEWAY_URL;
  const nextToken = (cfg.token !== undefined ? cfg.token : current.token).trim();
  try {
    localStorage.setItem(ASSET_GATEWAY_URL_KEY, nextUrl);
    if (nextToken) localStorage.setItem(ASSET_GATEWAY_TOKEN_KEY, nextToken);
    else localStorage.removeItem(ASSET_GATEWAY_TOKEN_KEY);
  } catch {
    // Ignore storage restriction
  }
  return { url: nextUrl, token: nextToken };
}

function gmRequest(details: {
  method: 'GET' | 'POST' | 'PUT' | 'HEAD';
  url: string;
  headers?: Record<string, string>;
  data?: string | Blob | ArrayBuffer;
  responseType?: 'text' | 'arraybuffer';
  timeout?: number;
}): Promise<{ status: number; responseText: string; response: unknown; responseHeaders: string }> {
  return new Promise((resolve, reject) => {
    if (typeof GM_xmlhttpRequest === 'function') {
      GM_xmlhttpRequest({
        method: details.method,
        url: details.url,
        headers: details.headers,
        data: details.data,
        responseType: details.responseType,
        timeout: details.timeout ?? 25_000,
        onload: (res) =>
          resolve({
            status: res.status,
            responseText: res.responseText ?? '',
            response: res.response,
            responseHeaders: res.responseHeaders ?? '',
          }),
        onerror: (err) => reject(new Error(String(err || 'GM_xmlhttpRequest error'))),
        ontimeout: () => reject(new Error('Request timeout')),
      });
      return;
    }

    fetch(details.url, {
      method: details.method,
      headers: details.headers,
      body: details.data as BodyInit | undefined,
    })
      .then(async (resp) => {
        const responseText = details.responseType === 'arraybuffer' ? '' : await resp.text();
        const response = details.responseType === 'arraybuffer' ? await resp.arrayBuffer() : responseText;
        const headerLines: string[] = [];
        resp.headers.forEach((v, k) => headerLines.push(`${k}: ${v}`));
        resolve({
          status: resp.status,
          responseText,
          response,
          responseHeaders: headerLines.join('\n'),
        });
      })
      .catch(reject);
  });
}

function extractHeader(rawHeaders: string, name: string): string {
  const lower = name.toLowerCase();
  for (const line of rawHeaders.split(/\r?\n/)) {
    const idx = line.indexOf(':');
    if (idx <= 0) continue;
    if (line.slice(0, idx).trim().toLowerCase() === lower) {
      return line.slice(idx + 1).trim();
    }
  }
  return '';
}

let cachedAssetUrlTransformer: ((plainUrl: string) => string) | null = null;

function extractExportedFunction(value: unknown): ((plainUrl: string) => string) | null {
  const queue: unknown[] = [value];
  const seen = new Set<unknown>();
  while (queue.length > 0 && seen.size < 12) {
    const candidate = queue.shift();
    if (!candidate || seen.has(candidate)) continue;
    seen.add(candidate);
    if (typeof candidate === 'function') {
      return candidate as (plainUrl: string) => string;
    }
    if (typeof candidate !== 'object') continue;
    const rec = candidate as Record<string, unknown>;
    for (const key of ['A', 'default']) {
      try {
        if (rec[key]) queue.push(rec[key]);
      } catch {
        // Ignore getter errors
      }
    }
  }
  return null;
}

function findAssetUrlTransformer(requireFn: WebpackRequire | null): ((plainUrl: string) => string) | null {
  if (cachedAssetUrlTransformer) return cachedAssetUrlTransformer;
  if (!requireFn?.m) return null;
  for (const id of Object.keys(requireFn.m)) {
    const factory = requireFn.m[id];
    if (typeof factory !== 'function') continue;
    let src = '';
    try {
      src = Function.prototype.toString.call(factory);
    } catch {
      continue;
    }
    if (!src.includes('invalid path') || !src.includes('encryptPath') || !src.includes('ENABLE_CRYPTO')) {
      continue;
    }
    try {
      const resolver = extractExportedFunction(requireFn(id));
      if (resolver) {
        cachedAssetUrlTransformer = resolver;
        return resolver;
      }
    } catch {
      // Skip module that cannot be required safely
    }
  }
  return null;
}

function buildOfficialAssetUrl(
  assetMap: AssetMapLike | null,
  requireFn: WebpackRequire | null,
  relativePath: string,
  cardHash: string,
): string | null {
  const win = getPageWindow() as Window & { primEnv?: PrimEnvLike };
  const root = String(win.primEnv?.ASSET_ROOT || '').replace(/\/+$/, '');
  if (!root) return null;

  const cleanRel = relativePath.replace(/^\/+/, '');
  const prefixed = cardHash ? cleanRel.replace(/([^/]+)$/, `${cardHash}_$1`) : cleanRel;
  const plainUrl = `${root}/${prefixed}`;

  const transformer = findAssetUrlTransformer(requireFn);
  let resolved = plainUrl;
  if (transformer) {
    try {
      const out = transformer(plainUrl);
      if (typeof out !== 'string' || !out) return null;
      resolved = out;
    } catch {
      return null;
    }
  } else if (win.primEnv?.ENABLE_CRYPTO) {
    return null;
  }

  if (resolved.startsWith('//')) {
    resolved = `${location.protocol}${resolved}`;
  }
  const qs =
    typeof assetMap?.getQueryString === 'function'
      ? assetMap.getQueryString(plainUrl) || assetMap.getQueryString(cleanRel) || ''
      : '';
  if (qs && !resolved.includes('?')) {
    resolved += qs;
  }
  return resolved;
}

async function existsInGatewayR2(gatewayUrl: string, relPath: string): Promise<boolean> {
  const encoded = relPath.split('/').map(encodeURIComponent).join('/');
  try {
    const res = await gmRequest({
      method: 'HEAD',
      url: `${gatewayUrl}/assets/${encoded}`,
      timeout: 10_000,
    });
    return res.status === 200 && extractHeader(res.responseHeaders, 'x-asset-source') === 'r2-hit';
  } catch {
    return false;
  }
}

async function uploadBinaryToGateway(
  cfg: AssetGatewayConfig,
  relPath: string,
  buffer: ArrayBuffer,
  contentType: string,
): Promise<void> {
  const encoded = relPath.split('/').map(encodeURIComponent).join('/');
  const res = await gmRequest({
    method: 'PUT',
    url: `${cfg.url}/api/upload/${encoded}`,
    headers: {
      Authorization: `Bearer ${cfg.token}`,
      'Content-Type': contentType,
    },
    data: new Blob([buffer], { type: contentType }),
    timeout: 30_000,
  });
  if (res.status < 200 || res.status >= 300) {
    throw new Error(`HTTP ${res.status}: ${res.responseText.slice(0, 140)}`);
  }
}

export async function pushStorySnapshotToGateway(
  snapshot: CapturedStorySnapshot,
  cfg: AssetGatewayConfig = readAssetGatewayConfig(),
): Promise<{ path: string; bytes: number }> {
  if (!cfg.token) {
    throw new Error('请先配置自有资源网关 ADMIN_TOKEN');
  }
  const cleanInfo = snapshot.path.replace(/^\/+/, '');
  const relPath = cleanInfo.startsWith('json/') ? cleanInfo : `json/${cleanInfo}`;
  const jsonText = JSON.stringify(snapshot.items);
  const encoded = relPath.split('/').map(encodeURIComponent).join('/');
  const res = await gmRequest({
    method: 'PUT',
    url: `${cfg.url}/api/upload/${encoded}`,
    headers: {
      Authorization: `Bearer ${cfg.token}`,
      'Content-Type': 'application/json; charset=utf-8',
    },
    data: jsonText,
    timeout: 25_000,
  });
  if (res.status < 200 || res.status >= 300) {
    throw new Error(`上传剧情失败 (HTTP ${res.status}): ${res.responseText.slice(0, 140)}`);
  }
  return { path: relPath, bytes: jsonText.length };
}

function dateStrToUnix(dateStr: string | undefined): number | undefined {
  if (!dateStr) return undefined;
  const ms = Date.parse(`${dateStr}T00:00:00+09:00`);
  return Number.isFinite(ms) ? Math.floor(ms / 1000) : undefined;
}

async function sleepMs(ms: number): Promise<void> {
  await new Promise((resolve) => setTimeout(resolve, ms));
}

function buildKnownStorySet(assetMap: AssetMapLike | null): Set<string> | null {
  if (!assetMap || typeof assetMap.getUrls !== 'function') return null;
  const urls = assetMap.getUrls();
  if (!Array.isArray(urls) || urls.length === 0) return null;
  const set = new Set<string>();
  for (const raw of urls) {
    if (typeof raw !== 'string') continue;
    const m = raw
      .replace(/\\/g, '/')
      .replace(/[?#].*$/, '')
      .match(/(?:^|\/)json\/([a-z0-9_-]+\/[a-z0-9_-]+\.json)$/i);
    if (m) set.add(m[1].toLowerCase());
  }
  return set.size > 0 ? set : null;
}

async function fetchWithTimeout(
  win: Window,
  url: string,
  timeoutMs = 10_000,
): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await win.fetch(url, {
      credentials: 'include',
      cache: 'no-store',
      signal: controller.signal,
    });
  } finally {
    clearTimeout(timer);
  }
}

async function callWithTimeout<T>(promise: Promise<T>, timeoutMs = 8_000): Promise<T | null> {
  let timer: ReturnType<typeof setTimeout> | null = null;
  try {
    return await Promise.race([
      promise,
      new Promise<null>((resolve) => {
        timer = setTimeout(() => resolve(null), timeoutMs);
      }),
    ]);
  } catch {
    return null;
  } finally {
    if (timer) clearTimeout(timer);
  }
}

async function fetchRawOfficialStoryJson(opts: {
  logicalPath: string;
  assetMap: AssetMapLike | null;
  requireFn: WebpackRequire | null;
  rawScenarioLoad?: RawScenarioLoader | null;
  scenarioModule?: ScenarioModuleLike | null;
  knownStories?: Set<string> | null;
}): Promise<unknown[] | null> {
  const clean = opts.logicalPath
    .trim()
    .replace(/^\/+/, '')
    .replace(/^assets\/json\//, '')
    .replace(/^json\//, '');
  if (!clean || !clean.endsWith('.json')) return null;

  // Never request paths absent from ASSET_MAP (prevents 404s completely)
  if (opts.knownStories && !opts.knownStories.has(clean.toLowerCase())) {
    return null;
  }

  const win = getPageWindow();
  // Step 1: Isolated direct fetch FIRST (never triggers game's fatal _handleError popup!)
  const officialUrl = buildOfficialAssetUrl(opts.assetMap, opts.requireFn, `json/${clean}`, '');
  let verifiedExists = false;
  if (officialUrl) {
    try {
      const resp = await fetchWithTimeout(win, officialUrl, 10_000);
      if (!resp.ok) {
        return null; // 404 / unavailable — abort cleanly without touching SCENARIO module
      }
      verifiedExists = true;
      const text = await resp.text();
      const trimmed = text.replace(/^\uFEFF/, '').trimStart();
      if (trimmed.startsWith('[')) {
        const parsed = JSON.parse(trimmed) as unknown;
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      }
      // Try module-level decryptResource if exposed directly
      if (typeof opts.scenarioModule?.decryptResource === 'function') {
        try {
          const dec = await callWithTimeout(
            Promise.resolve(opts.scenarioModule.decryptResource(text)),
            5_000,
          );
          const parsed = typeof dec === 'string' ? (JSON.parse(dec) as unknown) : dec;
          if (Array.isArray(parsed) && parsed.length > 0) return parsed;
        } catch {
          // Fall through to muted rawScenarioLoad
        }
      }
    } catch {
      return null;
    }
  }

  // Step 2: Only if file is verified HTTP 200 (or direct URL unavailable), call rawScenarioLoad
  // with _handleError muted and strict 8s timeout so it can NEVER pop the reload modal or hang.
  if (!opts.rawScenarioLoad || (!verifiedExists && officialUrl)) return null;

  const mod = opts.scenarioModule;
  const savedHandleError = mod?._handleError;
  if (mod && typeof savedHandleError === 'function') {
    mod._handleError = () => undefined;
  }
  try {
    for (const candidate of [`assets/json/${clean}`, `json/${clean}`, clean]) {
      const res = await callWithTimeout(opts.rawScenarioLoad(candidate), 8_000);
      if (Array.isArray(res) && res.length > 0) {
        return res;
      }
    }
    return null;
  } finally {
    if (mod && typeof savedHandleError === 'function') {
      mod._handleError = savedHandleError;
    }
  }
}

async function uploadStoryJsonIfMissing(opts: {
  cfg: AssetGatewayConfig;
  logicalPath: string;
  assetMap: AssetMapLike | null;
  requireFn: WebpackRequire | null;
  rawScenarioLoad?: RawScenarioLoader | null;
  scenarioModule?: ScenarioModuleLike | null;
  knownStories?: Set<string> | null;
}): Promise<'uploaded' | 'skipped' | 'failed'> {
  const clean = opts.logicalPath
    .trim()
    .replace(/^\/+/, '')
    .replace(/^assets\/json\//, '')
    .replace(/^json\//, '');
  const relPath = `json/${clean}`;
  if (await existsInGatewayR2(opts.cfg.url, relPath)) {
    return 'skipped';
  }
  const items = await fetchRawOfficialStoryJson({
    logicalPath: clean,
    assetMap: opts.assetMap,
    requireFn: opts.requireFn,
    rawScenarioLoad: opts.rawScenarioLoad,
    scenarioModule: opts.scenarioModule,
    knownStories: opts.knownStories,
  });
  if (!items || items.length === 0) {
    return 'failed';
  }
  const jsonText = JSON.stringify(items);
  const encoded = relPath.split('/').map(encodeURIComponent).join('/');
  const res = await gmRequest({
    method: 'PUT',
    url: `${opts.cfg.url}/api/upload/${encoded}`,
    headers: {
      Authorization: `Bearer ${opts.cfg.token}`,
      'Content-Type': 'application/json; charset=utf-8',
    },
    data: jsonText,
    timeout: 20_000,
  });
  return res.status >= 200 && res.status < 300 ? 'uploaded' : 'failed';
}

/**
 * Pulls and decrypts missing official scenario JSONs for a batch of story paths (e.g. from Story Radar)
 * safely (pre-checking ASSET_MAP & direct fetch, muting _handleError, with strict timeouts).
 */
export async function syncOfficialStoriesToGateway(opts: {
  paths: readonly string[];
  assetMap: AssetMapLike | null;
  requireFn: WebpackRequire | null;
  rawScenarioLoad: RawScenarioLoader | null;
  scenarioModule?: ScenarioModuleLike | null;
  cfg?: AssetGatewayConfig;
  limit?: number;
  onProgress?: (msg: string) => void;
}): Promise<OfficialStoryBatchSummary> {
  const cfg = opts.cfg ?? readAssetGatewayConfig();
  if (!cfg.token) {
    throw new Error('请先配置自有资源网关 ADMIN_TOKEN');
  }

  const knownStories = buildKnownStorySet(opts.assetMap);
  const unique = Array.from(new Set(opts.paths.filter(Boolean))).slice(0, opts.limit ?? 15);
  const summary: OfficialStoryBatchSummary = {
    checked: 0,
    uploaded: 0,
    skipped: 0,
    failed: 0,
  };

  for (const storyPath of unique) {
    summary.checked += 1;
    opts.onProgress?.(`直采雷达剧情 (${summary.checked}/${unique.length})...`);
    try {
      const outcome = await uploadStoryJsonIfMissing({
        cfg,
        logicalPath: storyPath,
        assetMap: opts.assetMap,
        requireFn: opts.requireFn,
        rawScenarioLoad: opts.rawScenarioLoad,
        scenarioModule: opts.scenarioModule,
        knownStories,
      });
      if (outcome === 'uploaded') {
        summary.uploaded += 1;
        await sleepMs(200);
      } else if (outcome === 'skipped') {
        summary.skipped += 1;
      } else {
        summary.failed += 1;
      }
    } catch {
      summary.failed += 1;
    }
  }

  return summary;
}

/**
 * Fetches recent card metadata from api.shinycolors.moe, pulls official card artwork AND raw story JSONs
 * safely without triggering game error modals, uploads missing assets to R2, and registers catalog.
 */
export async function syncRecentOfficialCardsToGateway(opts: {
  assetMap: AssetMapLike | null;
  requireFn: WebpackRequire | null;
  rawScenarioLoad?: RawScenarioLoader | null;
  scenarioModule?: ScenarioModuleLike | null;
  cfg?: AssetGatewayConfig;
  limit?: number;
  onProgress?: (msg: string) => void;
}): Promise<OfficialCardSyncSummary> {
  const cfg = opts.cfg ?? readAssetGatewayConfig();
  if (!cfg.token) {
    throw new Error('请先配置自有资源网关 ADMIN_TOKEN');
  }

  opts.onProgress?.('正在拉取最新卡片清单...');
  const recentRes = await gmRequest({
    method: 'GET',
    url: `${DATASITE_API_ROOT}/info/recentUpdate`,
    timeout: 12_000,
  });
  if (recentRes.status !== 200) {
    throw new Error(`拉取 shinycolors.moe 最新卡片列表失败 (HTTP ${recentRes.status})`);
  }

  const recentRaw = JSON.parse(recentRes.responseText) as unknown;
  const cards = (Array.isArray(recentRaw) ? recentRaw : []).slice(0, opts.limit ?? 8) as RecentCardItem[];
  const knownStories = buildKnownStorySet(opts.assetMap);

  const summary: OfficialCardSyncSummary = {
    checkedCards: 0,
    uploadedImages: 0,
    skippedImages: 0,
    uploadedStories: 0,
    skippedStories: 0,
    upsertedCatalogEntries: 0,
    failedCards: 0,
  };

  const catalogItems: Array<{ group: string; entry: Record<string, unknown> }> = [];
  const win = getPageWindow();

  for (const card of cards) {
    const rawType = String(card.cardType || '');
    const isProduce = rawType.startsWith('P_');
    const isSupport = rawType.startsWith('S_');
    const enzaId = String(card.enzaId || '').trim();
    const cardHash = String(card.cardHash || '').trim();
    if ((!isProduce && !isSupport) || !/^\d{6,12}$/.test(enzaId)) continue;

    summary.checkedCards += 1;
    opts.onProgress?.(`直采新卡 (${summary.checkedCards}/${cards.length}) ${card.cardName || enzaId}...`);

    const artRelPaths = isProduce
      ? [
          `images/content/idols/card/${enzaId}.jpg`,
          `images/content/idols/fes_card/${enzaId}.jpg`,
        ]
      : [`images/content/support_idols/card/${enzaId}.jpg`];

    let cardHadErr = false;
    for (const relPath of artRelPaths) {
      if (await existsInGatewayR2(cfg.url, relPath)) {
        summary.skippedImages += 1;
        continue;
      }
      if (!cardHash) continue;
      const officialUrl = buildOfficialAssetUrl(opts.assetMap, opts.requireFn, relPath, cardHash);
      if (!officialUrl) continue;

      try {
        const resp = await fetchWithTimeout(win, officialUrl, 10_000);
        if (!resp.ok) continue;
        const ct = (resp.headers.get('Content-Type') || 'image/jpeg').toLowerCase();
        if (ct.includes('text/html')) continue;
        const buf = await resp.arrayBuffer();
        if (buf.byteLength < 512) continue;
        await uploadBinaryToGateway(cfg, relPath, buf, ct.startsWith('image/') ? ct : 'image/jpeg');
        summary.uploadedImages += 1;
      } catch {
        cardHadErr = true;
      }
    }

    // Fetch episode links for catalog registration AND safely pull raw decrypted story JSONs
    if (card.cardUuid) {
      try {
        const epEndpoint = isProduce ? 'pCardInfo' : 'sCardInfo';
        const epField = isProduce ? 'cardIdolEvents' : 'cardSupportEvents';
        const detailRes = await gmRequest({
          method: 'GET',
          url: `${DATASITE_API_ROOT}/info/${epEndpoint}?cardId=${encodeURIComponent(card.cardUuid)}`,
          timeout: 10_000,
        });
        if (detailRes.status === 200) {
          const detail = JSON.parse(detailRes.responseText) as Record<string, unknown>;
          const events = (Array.isArray(detail[epField]) ? detail[epField] : []) as CardEventItem[];
          const comms = events
            .filter((ev) => ev && ev.eventId)
            .map((ev, idx) => ({
              name: `第${idx + 1}話`,
              title: String(ev.eventTitle || ev.eventName || ''),
              jsonPath: `produce_events/${String(ev.eventId)}.json`,
            }));
          const thumb = isProduce
            ? `images/content/idols/icon/${enzaId}.png`
            : `images/content/support_idols/icon/${enzaId}.png`;
          catalogItems.push({
            group: isProduce ? 'produceIdolEvents' : 'supportIdolEvents',
            entry: {
              thumb,
              characterId: card.idolId ? String(card.idolId) : undefined,
              openAt: dateStrToUnix(card.releaseDate),
              name: String(detail.cardName || card.cardName || '').trim(),
              communications: comms,
            },
          });

          for (const comm of comms) {
            try {
              const outcome = await uploadStoryJsonIfMissing({
                cfg,
                logicalPath: comm.jsonPath,
                assetMap: opts.assetMap,
                requireFn: opts.requireFn,
                rawScenarioLoad: opts.rawScenarioLoad,
                scenarioModule: opts.scenarioModule,
                knownStories,
              });
              if (outcome === 'uploaded') {
                summary.uploadedStories += 1;
                await sleepMs(150);
              } else if (outcome === 'skipped') {
                summary.skippedStories += 1;
              }
            } catch {
              // Non-fatal
            }
          }
        }
      } catch {
        cardHadErr = true;
      }
    }

    if (cardHadErr) summary.failedCards += 1;
  }

  if (catalogItems.length > 0) {
    const upsertRes = await gmRequest({
      method: 'POST',
      url: `${cfg.url}/api/catalog/upsert`,
      headers: {
        Authorization: `Bearer ${cfg.token}`,
        'Content-Type': 'application/json',
      },
      data: JSON.stringify({ items: catalogItems }),
      timeout: 20_000,
    });
    if (upsertRes.status >= 200 && upsertRes.status < 300) {
      summary.upsertedCatalogEntries = catalogItems.length;
    }
  }

  return summary;
}
