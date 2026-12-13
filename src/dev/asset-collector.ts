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
  getQueryString?: (urlOrPath: string) => string;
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

async function fetchRawOfficialStoryJson(
  rawScenarioLoad: RawScenarioLoader,
  logicalPath: string,
): Promise<unknown[] | null> {
  const clean = logicalPath.trim().replace(/^\/+/, '').replace(/^assets\/json\//, '').replace(/^json\//, '');
  if (!clean || !clean.endsWith('.json')) return null;

  for (const candidate of [`assets/json/${clean}`, clean]) {
    try {
      const res = await rawScenarioLoad(candidate);
      if (Array.isArray(res) && res.length > 0) {
        return res;
      }
    } catch {
      // Try next candidate format
    }
  }
  return null;
}

async function uploadStoryJsonIfMissing(
  cfg: AssetGatewayConfig,
  rawScenarioLoad: RawScenarioLoader,
  logicalPath: string,
): Promise<'uploaded' | 'skipped' | 'failed'> {
  const clean = logicalPath.trim().replace(/^\/+/, '').replace(/^assets\/json\//, '').replace(/^json\//, '');
  const relPath = `json/${clean}`;
  if (await existsInGatewayR2(cfg.url, relPath)) {
    return 'skipped';
  }
  const items = await fetchRawOfficialStoryJson(rawScenarioLoad, clean);
  if (!items || items.length === 0) {
    return 'failed';
  }
  const jsonText = JSON.stringify(items);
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
  return res.status >= 200 && res.status < 300 ? 'uploaded' : 'failed';
}

/**
 * Pulls and decrypts missing official scenario JSONs for a batch of story paths (e.g. from Story Radar)
 * directly via the game's original SCENARIO.load and uploads them into your R2 gateway.
 */
export async function syncOfficialStoriesToGateway(opts: {
  paths: readonly string[];
  rawScenarioLoad: RawScenarioLoader | null;
  cfg?: AssetGatewayConfig;
  limit?: number;
}): Promise<OfficialStoryBatchSummary> {
  const cfg = opts.cfg ?? readAssetGatewayConfig();
  if (!cfg.token) {
    throw new Error('请先配置自有资源网关 ADMIN_TOKEN');
  }
  if (!opts.rawScenarioLoad) {
    throw new Error('游戏原生 SCENARIO.load 尚未就绪，请进入游戏主页后再试');
  }

  const unique = Array.from(new Set(opts.paths.filter(Boolean))).slice(0, opts.limit ?? 25);
  const summary: OfficialStoryBatchSummary = {
    checked: 0,
    uploaded: 0,
    skipped: 0,
    failed: 0,
  };

  for (const storyPath of unique) {
    summary.checked += 1;
    try {
      const outcome = await uploadStoryJsonIfMissing(cfg, opts.rawScenarioLoad, storyPath);
      if (outcome === 'uploaded') {
        summary.uploaded += 1;
        await sleepMs(250);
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
 * directly using the logged-in game's encrypted CDN resolver & SCENARIO.load, uploads missing assets
 * to your R2 gateway, and registers the card & episodes into `/api/catalog/upsert`.
 */
export async function syncRecentOfficialCardsToGateway(opts: {
  assetMap: AssetMapLike | null;
  requireFn: WebpackRequire | null;
  rawScenarioLoad?: RawScenarioLoader | null;
  cfg?: AssetGatewayConfig;
  limit?: number;
}): Promise<OfficialCardSyncSummary> {
  const cfg = opts.cfg ?? readAssetGatewayConfig();
  if (!cfg.token) {
    throw new Error('请先配置自有资源网关 ADMIN_TOKEN');
  }

  const recentRes = await gmRequest({
    method: 'GET',
    url: `${DATASITE_API_ROOT}/info/recentUpdate`,
    timeout: 15_000,
  });
  if (recentRes.status !== 200) {
    throw new Error(`拉取 shinycolors.moe 最新卡片列表失败 (HTTP ${recentRes.status})`);
  }

  const recentRaw = JSON.parse(recentRes.responseText) as unknown;
  const cards = (Array.isArray(recentRaw) ? recentRaw : []).slice(0, opts.limit ?? 10) as RecentCardItem[];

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
        const resp = await win.fetch(officialUrl, { credentials: 'include', cache: 'no-store' });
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

    // Fetch episode links for catalog registration AND directly pull raw decrypted story JSONs
    if (card.cardUuid) {
      try {
        const epEndpoint = isProduce ? 'pCardInfo' : 'sCardInfo';
        const epField = isProduce ? 'cardIdolEvents' : 'cardSupportEvents';
        const detailRes = await gmRequest({
          method: 'GET',
          url: `${DATASITE_API_ROOT}/info/${epEndpoint}?cardId=${encodeURIComponent(card.cardUuid)}`,
          timeout: 12_000,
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

          // Directly pull & decrypt any missing episode JSONs for this card via native SCENARIO.load
          if (opts.rawScenarioLoad) {
            for (const comm of comms) {
              try {
                const outcome = await uploadStoryJsonIfMissing(cfg, opts.rawScenarioLoad, comm.jsonPath);
                if (outcome === 'uploaded') {
                  summary.uploadedStories += 1;
                  await sleepMs(200);
                } else if (outcome === 'skipped') {
                  summary.skippedStories += 1;
                }
              } catch {
                // Non-fatal; continue remaining episodes
              }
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
