import { getPageWindow } from '../boot/page-window';
import type { WebpackRequire } from '../boot/capture-require';
import type { CapturedStorySnapshot } from './story-editor';
import { RADAR_CHARACTER_NAMES, type RadarStoryEntry } from './story-radar';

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
  uploadedWhispers: number;
  skippedWhispers: number;
  failedWhispers: number;
  upsertedCatalogEntries: number;
  failedCards: number;
}

export interface WhisperTrackAsset {
  supportIdolId: string;
  filename: string;
  /** Normalized relative path under assets/, e.g. `sounds/voice/whisper/2040120190/01.m4a` */
  relPath: string;
  rawAssetPath: string;
}

export interface WhisperDiscoveryResult {
  byCard: Map<string, WhisperTrackAsset[]>;
  totalTracks: number;
  /** Up to 5 raw whisper-related URLs from ASSET_MAP for diagnostics */
  diagnosticSamples: string[];
}

export interface WhisperSyncSummary {
  checkedCards: number;
  checkedTracks: number;
  uploadedTracks: number;
  skippedTracks: number;
  failedTracks: number;
  missingCards: string[];
}

export interface OfficialStoryBatchSummary {
  checked: number;
  uploaded: number;
  skipped: number;
  failed: number;
  upsertedCatalogEntries: number;
}

export interface DiscoveredOfficialCards {
  produceIds: string[];
  supportIds: string[];
}

export interface OfficialNewCardCandidate {
  enzaId: string;
  isProduce: boolean;
  matchedRadar: boolean;
}

export interface GatewayCatalogSnapshot {
  loaded: boolean;
  existingCardIds: Set<string>;
  existingStoryPaths: Set<string>;
}

export interface CatalogUpsertItem {
  group: 'produceIdolEvents' | 'supportIdolEvents' | 'gameEvents' | 'specialEvents' | 'characterEvents';
  entry: Record<string, unknown>;
}

export type CollectLogLevel = 'info' | 'ok' | 'skip' | 'warn' | 'err';

export interface CollectHooks {
  signal?: AbortSignal;
  onLog?: (level: CollectLogLevel, text: string) => void;
  onStep?: (done: number, total: number, label: string) => void;
  onStats?: (stats: {
    uploadedImages: number;
    uploadedStories: number;
    upsertedCatalog: number;
    skipped: number;
    failed: number;
  }) => void;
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

export interface AssetMapLike {
  getUrls?: () => unknown[];
  getQueryString?: (urlOrPath: string) => string;
}

export interface ScenarioModuleLike {
  load?: (rawPath: string, ...rest: unknown[]) => Promise<unknown>;
  _handleError?: (...args: unknown[]) => unknown;
  decryptResource?: (data: unknown) => unknown;
}

export interface ApiClientLike {
  get?: (path: string, query?: Record<string, unknown>, headers?: Record<string, unknown>) => Promise<unknown>;
  post?: (path: string, body?: Record<string, unknown>, headers?: Record<string, unknown>) => Promise<unknown>;
}

export interface WhisperVoiceApiTrackMeta {
  id: string;
  filename: string;
  voiceHash: string;
  title: string;
}

export interface OfficialStatusMaxCardMeta {
  cardId: string;
  isProduce: boolean;
  cardHash: string;
  cardName: string;
  events: Array<{ eventId: string; title: string }>;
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

export function gmRequest(details: {
  method: 'GET' | 'POST' | 'PUT' | 'HEAD';
  url: string;
  headers?: Record<string, string>;
  data?: string | Blob | ArrayBuffer;
  responseType?: 'text' | 'arraybuffer';
  timeout?: number;
  signal?: AbortSignal;
}): Promise<{ status: number; responseText: string; response: unknown; responseHeaders: string }> {
  const timeoutMs = details.timeout ?? 15_000;
  return new Promise((resolve, reject) => {
    if (details.signal?.aborted) {
      reject(new Error('Aborted'));
      return;
    }

    let settled = false;
    let gmHandle: { abort?: () => void } | void;
    let hardTimer: ReturnType<typeof setTimeout> | null = null;

    const cleanup = () => {
      if (hardTimer) {
        clearTimeout(hardTimer);
        hardTimer = null;
      }
      details.signal?.removeEventListener('abort', onExternalAbort);
    };

    const fail = (err: Error) => {
      if (settled) return;
      settled = true;
      cleanup();
      reject(err);
    };

    const succeed = (val: {
      status: number;
      responseText: string;
      response: unknown;
      responseHeaders: string;
    }) => {
      if (settled) return;
      settled = true;
      cleanup();
      resolve(val);
    };

    const onExternalAbort = () => {
      try {
        gmHandle?.abort?.();
      } catch {
        // Ignore abort errors
      }
      fail(new Error('Aborted'));
    };

    details.signal?.addEventListener('abort', onExternalAbort, { once: true });

    // Hard JS-side timeout guard so Violentmonkey/Firefox can NEVER hang indefinitely
    hardTimer = setTimeout(() => {
      try {
        gmHandle?.abort?.();
      } catch {
        // Ignore
      }
      fail(new Error(`Request timeout (${timeoutMs}ms)`));
    }, timeoutMs + 1500);

    if (typeof GM_xmlhttpRequest === 'function') {
      try {
        gmHandle = GM_xmlhttpRequest({
          method: details.method,
          url: details.url,
          headers: details.headers,
          data: details.data,
          responseType: details.responseType,
          timeout: timeoutMs,
          onload: (res) =>
            succeed({
              status: res.status,
              responseText: res.responseText ?? '',
              response: res.response,
              responseHeaders: res.responseHeaders ?? '',
            }),
          onerror: (err) => fail(new Error(String(err || 'GM_xmlhttpRequest error'))),
          ontimeout: () => fail(new Error(`GM timeout (${timeoutMs}ms)`)),
          onabort: () => fail(new Error('GM aborted')),
        });
      } catch (err) {
        fail(err instanceof Error ? err : new Error(String(err)));
      }
      return;
    }

    const controller = new AbortController();
    const fetchTimer = setTimeout(() => controller.abort(), timeoutMs);
    fetch(details.url, {
      method: details.method,
      headers: details.headers,
      body: details.data as BodyInit | undefined,
      signal: controller.signal,
    })
      .then(async (resp) => {
        const responseText = details.responseType === 'arraybuffer' ? '' : await resp.text();
        const response = details.responseType === 'arraybuffer' ? await resp.arrayBuffer() : responseText;
        const headerLines: string[] = [];
        resp.headers.forEach((v, k) => headerLines.push(`${k}: ${v}`));
        succeed({
          status: resp.status,
          responseText,
          response,
          responseHeaders: headerLines.join('\n'),
        });
      })
      .catch((err) => fail(err instanceof Error ? err : new Error(String(err))))
      .finally(() => clearTimeout(fetchTimer));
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

export function buildOfficialAssetUrl(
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

async function checkGatewayR2Asset(
  gatewayUrl: string,
  relPath: string,
  signal?: AbortSignal,
): Promise<'r2-hit' | 'fallback-archived' | 'miss'> {
  const encoded = relPath.split('/').map(encodeURIComponent).join('/');
  try {
    const res = await gmRequest({
      method: 'HEAD',
      url: `${gatewayUrl}/assets/${encoded}?_=${Date.now()}`,
      headers: {
        'Cache-Control': 'no-cache',
      },
      timeout: 8_000,
      signal,
    });
    if (res.status !== 200) return 'miss';
    const src = extractHeader(res.responseHeaders, 'x-asset-source').toLowerCase();
    if (src === 'r2-hit') return 'r2-hit';
    if (src === 'fallback-archived') return 'fallback-archived';
    return 'miss';
  } catch {
    return 'miss';
  }
}

export async function existsInGatewayR2(
  gatewayUrl: string,
  relPath: string,
  signal?: AbortSignal,
): Promise<boolean> {
  return (await checkGatewayR2Asset(gatewayUrl, relPath, signal)) !== 'miss';
}

export async function uploadBinaryToGateway(
  cfg: AssetGatewayConfig,
  relPath: string,
  buffer: ArrayBuffer,
  contentType: string,
  signal?: AbortSignal,
  timeoutMs = 18_000,
): Promise<void> {
  const encoded = relPath.split('/').map(encodeURIComponent).join('/');
  // Pass raw ArrayBuffer directly (avoids Firefox Violentmonkey Blob structured-clone hangs)
  const res = await gmRequest({
    method: 'PUT',
    url: `${cfg.url}/api/upload/${encoded}`,
    headers: {
      Authorization: `Bearer ${cfg.token}`,
      'Content-Type': contentType,
    },
    data: buffer,
    timeout: timeoutMs,
    signal,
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

const WHISPER_AUDIO_PATH_RE =
  /(?:^|\/)(sounds\/voice\/whisper\/(\d{6,12})\/([^/?#]+\.(?:m4a|mp3|ogg|wav)))$/i;

export function guessAudioContentType(relPath: string): string {
  const lower = relPath.toLowerCase();
  if (lower.endsWith('.m4a')) return 'audio/mp4';
  if (lower.endsWith('.mp3')) return 'audio/mpeg';
  if (lower.endsWith('.ogg')) return 'audio/ogg';
  if (lower.endsWith('.wav')) return 'audio/wav';
  return 'application/octet-stream';
}

export function isLikelyAudioBuffer(buf: ArrayBuffer): boolean {
  if (buf.byteLength < 512) return false;
  const view = new Uint8Array(buf, 0, Math.min(buf.byteLength, 64));
  let pos = 0;
  while (
    pos < view.length &&
    (view[pos] === 0x20 || view[pos] === 0x09 || view[pos] === 0x0a || view[pos] === 0x0d)
  ) {
    pos += 1;
  }
  const first = view[pos] ?? 0;
  // Reject HTML / JSON text responses masquerading as audio
  return first !== 0x3c && first !== 0x7b && first !== 0x5b;
}

export function discoverWhisperAssetsFromUrls(
  urls: readonly unknown[],
  filterSupportIdolId?: string,
): WhisperDiscoveryResult {
  const filterId = filterSupportIdolId?.trim() || '';
  const byCard = new Map<string, WhisperTrackAsset[]>();
  const seenRel = new Set<string>();
  const diagnosticSamples: string[] = [];

  for (const raw of urls) {
    if (typeof raw !== 'string' || !raw) continue;
    const cleaned = raw.replace(/\\/g, '/').replace(/[?#].*$/, '');
    if (diagnosticSamples.length < 5 && /whisper/i.test(cleaned)) {
      diagnosticSamples.push(cleaned);
    }
    const match = cleaned.match(WHISPER_AUDIO_PATH_RE);
    if (!match) continue;
    const relPath = match[1];
    const supportIdolId = match[2];
    const filename = match[3];
    if (filterId && supportIdolId !== filterId) continue;

    const dedupKey = relPath.toLowerCase();
    if (seenRel.has(dedupKey)) continue;
    seenRel.add(dedupKey);

    let list = byCard.get(supportIdolId);
    if (!list) {
      list = [];
      byCard.set(supportIdolId, list);
    }
    list.push({
      supportIdolId,
      filename,
      relPath,
      rawAssetPath: cleaned,
    });
  }

  let totalTracks = 0;
  for (const list of byCard.values()) {
    list.sort((a, b) =>
      a.filename.localeCompare(b.filename, undefined, { numeric: true, sensitivity: 'base' }),
    );
    totalTracks += list.length;
  }

  return { byCard, totalTracks, diagnosticSamples };
}

export function discoverWhisperAssetsInAssetMap(
  assetMap: AssetMapLike | null,
  filterSupportIdolId?: string,
): WhisperDiscoveryResult {
  if (!assetMap || typeof assetMap.getUrls !== 'function') {
    return { byCard: new Map(), totalTracks: 0, diagnosticSamples: [] };
  }
  const urls = assetMap.getUrls();
  if (!Array.isArray(urls) || urls.length === 0) {
    return { byCard: new Map(), totalTracks: 0, diagnosticSamples: [] };
  }
  return discoverWhisperAssetsFromUrls(urls, filterSupportIdolId);
}

export function deriveCharacterIdFromCardId(cardId: string): string | undefined {
  if (!/^[12]\d{9}$/.test(cardId)) return undefined;
  const num = Number(cardId.slice(3, 6));
  if (!Number.isFinite(num) || num <= 0 || num > 99) return undefined;
  return String(num);
}

/**
 * Pure scanner: extracts all P-card (`1xxxxxxxxx`) and S-card (`2xxxxxxxxx`) IDs
 * directly from official in-memory `ASSET_MAP.getUrls()`, requiring zero third-party APIs.
 */
export function discoverCardIdsFromUrls(urls: readonly unknown[]): DiscoveredOfficialCards {
  const produceSet = new Set<string>();
  const supportSet = new Set<string>();

  for (const raw of urls) {
    if (typeof raw !== 'string' || !raw) continue;
    const cleaned = raw.replace(/\\/g, '/').replace(/[?#].*$/, '');

    const pMatch = cleaned.match(
      /(?:^|\/)(?:images\/content\/idols\/(?:icon|card|fes_card|sd|stand)\/|movies\/idols\/card\/)(1\d{9})(?:\.[a-z0-9]+)$/i,
    );
    if (pMatch) {
      produceSet.add(pMatch[1]);
      continue;
    }

    const sMatch =
      cleaned.match(/(?:^|\/)images\/content\/support_idols\/(?:icon|card)\/(2\d{9})(?:\.[a-z0-9]+)$/i) ??
      cleaned.match(/(?:^|\/)sounds\/voice\/whisper\/(2\d{9})\//i);
    if (sMatch) {
      supportSet.add(sMatch[1]);
    }
  }

  return {
    produceIds: Array.from(produceSet).sort(),
    supportIds: Array.from(supportSet).sort(),
  };
}

/**
 * Pure selector: diffs official `ASSET_MAP` card IDs against cards already registered in
 * our R2 `/catalog`, prioritizing cards matching newly detected Story Radar entries and
 * newest card sequence numbers.
 */
export function selectOfficialNewCardCandidates(params: {
  discovered: DiscoveredOfficialCards;
  existingCardIds: ReadonlySet<string>;
  radarNewEntries?: readonly RadarStoryEntry[];
  limit?: number;
}): OfficialNewCardCandidate[] {
  const hotKeys = new Set<string>();
  for (const entry of params.radarNewEntries ?? []) {
    if (entry.category !== 'produce_events' || !entry.cardType || !entry.characterId) continue;
    const charNum = String(Number(entry.characterId));
    if (charNum && charNum !== 'NaN') {
      hotKeys.add(`${entry.cardType}:${charNum}`);
    }
  }

  const candidates: Array<OfficialNewCardCandidate & { tier: number; seq: number }> = [];
  const pushCard = (enzaId: string, isProduce: boolean) => {
    if (params.existingCardIds.has(enzaId)) return;
    const charId = deriveCharacterIdFromCardId(enzaId);
    const isPromo = enzaId[1] === '9';
    const key = charId ? `${isProduce ? 'Produce' : 'Support'}:${charId}` : '';
    const matchedRadar = Boolean(key && hotKeys.has(key));
    const tier = matchedRadar && !isPromo ? 0 : !isPromo ? 1 : matchedRadar ? 2 : 3;
    const seq = Number(enzaId.slice(6, 9)) || 0;
    candidates.push({ enzaId, isProduce, matchedRadar, tier, seq });
  };

  for (const id of params.discovered.produceIds) pushCard(id, true);
  for (const id of params.discovered.supportIds) pushCard(id, false);

  candidates.sort((a, b) => {
    if (a.tier !== b.tier) return a.tier - b.tier;
    if (a.seq !== b.seq) return b.seq - a.seq;
    return b.enzaId.localeCompare(a.enzaId);
  });

  const cap = Math.max(1, params.limit ?? 20);
  return candidates.slice(0, cap).map(({ enzaId, isProduce, matchedRadar }) => ({
    enzaId,
    isProduce,
    matchedRadar,
  }));
}

/**
 * Pure builder: groups newly collected radar event/special story paths that are absent
 * from our R2 `/catalog` into `/api/catalog/upsert` payloads so Studio displays them immediately.
 */
export function buildRadarCatalogUpsertItems(params: {
  readyPaths: readonly string[];
  existingStoryPaths: ReadonlySet<string>;
  nowUnix?: number;
}): CatalogUpsertItem[] {
  const nowUnix = params.nowUnix ?? Math.floor(Date.now() / 1000);
  const gameEventGroups = new Map<string, Array<{ epNum: number; path: string }>>();
  const preloadedCardGroups = new Map<
    string,
    {
      isProduce: boolean;
      charId3: string;
      cardSeq: string;
      eps: Array<{ epNum: number; path: string }>;
    }
  >();
  const specialPaths: Array<{ storyId: string; path: string }> = [];
  const seenSpecialPaths = new Set<string>();

  for (const raw of params.readyPaths) {
    const clean = raw
      .trim()
      .replace(/^\/+/, '')
      .replace(/^assets\/json\//, '')
      .replace(/^json\//, '');
    if (!clean || params.existingStoryPaths.has(clean.toLowerCase())) continue;

    const eventMatch = clean.match(/^game_event_communications\/(\d{7})(\d{2})\.json$/i);
    if (eventMatch) {
      const prefix = eventMatch[1];
      const epNum = Number(eventMatch[2]);
      const list = gameEventGroups.get(prefix) ?? [];
      if (!list.some((x) => x.path === clean)) {
        list.push({ epNum, path: clean });
        gameEventGroups.set(prefix, list);
      }
      continue;
    }

    const cardEventMatch = clean.match(/^produce_events\/([23])(\d{3})(\d{3})(\d{2})\.json$/i);
    if (cardEventMatch) {
      const isProduce = cardEventMatch[1] === '2';
      const charId3 = cardEventMatch[2];
      const cardSeq = cardEventMatch[3];
      const epNum = Number(cardEventMatch[4]);
      const key = `${cardEventMatch[1]}-${charId3}-${cardSeq}`;
      let group = preloadedCardGroups.get(key);
      if (!group) {
        group = { isProduce, charId3, cardSeq, eps: [] };
        preloadedCardGroups.set(key, group);
      }
      if (!group.eps.some((x) => x.path === clean)) {
        group.eps.push({ epNum, path: clean });
      }
      continue;
    }

    const specialMatch = clean.match(/^special_communications\/([a-z0-9_-]+)\.json$/i);
    if (specialMatch && !seenSpecialPaths.has(clean.toLowerCase())) {
      seenSpecialPaths.add(clean.toLowerCase());
      specialPaths.push({ storyId: specialMatch[1], path: clean });
    }
  }

  const items: CatalogUpsertItem[] = [];

  for (const [, group] of Array.from(preloadedCardGroups.entries()).sort((a, b) =>
    a[0].localeCompare(b[0]),
  )) {
    group.eps.sort((a, b) => a.epNum - b.epNum || a.path.localeCompare(b.path));
    const charName = RADAR_CHARACTER_NAMES[group.charId3] || group.charId3;
    const charNum = String(Number(group.charId3));
    const communications = group.eps.map((ep) => ({
      name: ep.epNum === 11 && group.isProduce ? 'True End' : `第${ep.epNum}話`,
      title: ep.epNum === 11 && group.isProduce ? 'True End' : `Episode ${String(ep.epNum).padStart(2, '0')}`,
      jsonPath: ep.path,
    }));
    items.push({
      group: group.isProduce ? 'produceIdolEvents' : 'supportIdolEvents',
      entry: {
        characterId: charNum !== 'NaN' ? charNum : undefined,
        openAt: nowUnix,
        name: `【待命名新卡 ${charName}】${group.isProduce ? 'P卡' : 'S卡'} #${group.cardSeq}`,
        communications,
      },
    });
  }

  for (const [prefix, eps] of Array.from(gameEventGroups.entries()).sort((a, b) =>
    a[0].localeCompare(b[0]),
  )) {
    eps.sort((a, b) => a.epNum - b.epNum || a.path.localeCompare(b.path));
    const communications = eps.map((ep) => ({
      name: ep.epNum === 1 ? 'オープニング' : `第${ep.epNum - 1}話`,
      title: `Episode ${String(ep.epNum).padStart(2, '0')}`,
      jsonPath: ep.path,
    }));
    items.push({
      group: 'gameEvents',
      entry: {
        openAt: nowUnix,
        name: `活动剧情 #${prefix}`,
        communications,
      },
    });
  }

  for (const sp of specialPaths.sort((a, b) => a.path.localeCompare(b.path))) {
    items.push({
      group: 'specialEvents',
      entry: {
        openAt: nowUnix,
        name: `特别剧情 #${sp.storyId}`,
        communications: [
          {
            name: sp.storyId,
            title: sp.storyId,
            jsonPath: sp.path,
          },
        ],
      },
    });
  }

  return items;
}

export async function fetchGatewayCatalogSnapshot(
  gatewayUrl: string,
  signal?: AbortSignal,
): Promise<GatewayCatalogSnapshot> {
  const existingCardIds = new Set<string>();
  const existingStoryPaths = new Set<string>();
  try {
    const res = await gmRequest({
      method: 'GET',
      url: `${gatewayUrl}/catalog?_=${Date.now()}`,
      headers: { 'Cache-Control': 'no-cache' },
      timeout: 12_000,
      signal,
    });
    if (res.status !== 200) {
      return { loaded: false, existingCardIds, existingStoryPaths };
    }
    const parsed = JSON.parse(res.responseText) as Record<string, unknown>;
    const groups = [
      'produceIdolEvents',
      'supportIdolEvents',
      'gameEvents',
      'specialEvents',
      'characterEvents',
    ];
    for (const group of groups) {
      const entries = parsed[group];
      if (!Array.isArray(entries)) continue;
      for (const rawEntry of entries) {
        if (!rawEntry || typeof rawEntry !== 'object') continue;
        const entry = rawEntry as Record<string, unknown>;
        const thumb = typeof entry.thumb === 'string' ? entry.thumb : '';
        const cardMatch = thumb.match(/(?:^|\/)(?:idols|support_idols)\/icon\/([12]\d{9})\.[a-z0-9]+$/i);
        if (cardMatch) existingCardIds.add(cardMatch[1]);
        const comms = entry.communications;
        if (Array.isArray(comms)) {
          for (const rawComm of comms) {
            if (!rawComm || typeof rawComm !== 'object') continue;
            const jp = typeof (rawComm as Record<string, unknown>).jsonPath === 'string'
              ? ((rawComm as Record<string, unknown>).jsonPath as string)
              : '';
            const norm = jp
              .trim()
              .replace(/^\/+/, '')
              .replace(/^assets\/json\//, '')
              .replace(/^json\//, '')
              .toLowerCase();
            if (norm) existingStoryPaths.add(norm);
          }
        }
      }
    }
    return { loaded: true, existingCardIds, existingStoryPaths };
  } catch {
    return { loaded: false, existingCardIds, existingStoryPaths };
  }
}

const OBSERVED_OFFICIAL_CARD_PATH_RE =
  /(?:gacha|statusMax|characterAlbums|userIdols|userSupportIdols)/i;

const observedOfficialCards = new Map<string, OfficialStatusMaxCardMeta>();

export function clearObservedOfficialCards(): void {
  observedOfficialCards.clear();
}

export function getObservedOfficialCards(): OfficialStatusMaxCardMeta[] {
  return Array.from(observedOfficialCards.values());
}

function mergeObservedCardMeta(next: OfficialStatusMaxCardMeta): void {
  const prev = observedOfficialCards.get(next.cardId);
  if (!prev) {
    observedOfficialCards.set(next.cardId, next);
    return;
  }
  const eventMap = new Map<string, { eventId: string; title: string }>();
  for (const ev of prev.events) eventMap.set(ev.eventId, ev);
  for (const ev of next.events) {
    const old = eventMap.get(ev.eventId);
    eventMap.set(ev.eventId, {
      eventId: ev.eventId,
      title: ev.title || old?.title || '',
    });
  }
  observedOfficialCards.set(next.cardId, {
    cardId: next.cardId,
    isProduce: next.isProduce,
    cardHash: next.cardHash || prev.cardHash,
    cardName: next.cardName || prev.cardName,
    events: Array.from(eventMap.values()),
  });
}

/**
 * Passively extracts already-released P/S card metadata (`id`, `hash`, `name`, story events)
 * from normal in-game API responses (gacha, card preview statusMax, album, etc.).
 * Zero extra API calls and zero risk of triggering official error code 1180 on unreleased cards.
 */
export function recordObservedOfficialCardsFromApi(reqPath: string, body: unknown): number {
  if (!body || typeof body !== 'object') return 0;
  if (reqPath && !OBSERVED_OFFICIAL_CARD_PATH_RE.test(reqPath)) return 0;

  let found = 0;
  let visitedCount = 0;
  const seen = new WeakSet<object>();

  const walk = (node: unknown, depth: number): void => {
    if (!node || typeof node !== 'object' || depth > 5 || visitedCount >= 400) return;
    if (seen.has(node)) return;
    seen.add(node);
    visitedCount += 1;

    if (Array.isArray(node)) {
      for (const item of node) {
        if (visitedCount >= 400) break;
        walk(item, depth + 1);
      }
      return;
    }

    const rec = node as Record<string, unknown>;
    const rawId = typeof rec.id === 'string' || typeof rec.id === 'number' ? String(rec.id).trim() : '';
    const rawHash = typeof rec.hash === 'string' ? rec.hash.trim() : '';

    if (/^[12]\d{9}$/.test(rawId) && /^[a-f0-9]{16,64}$/i.test(rawHash)) {
      const isProduce = rawId[0] === '1';
      const meta = extractCardMetaFromStatusMax(rec, isProduce, rawId);
      if (meta && meta.cardHash) {
        mergeObservedCardMeta(meta);
        found += 1;
      }
    }

    for (const key of Object.keys(rec)) {
      if (visitedCount >= 400) break;
      const child = rec[key];
      if (child && typeof child === 'object') {
        walk(child, depth + 1);
      }
    }
  };

  walk(body, 0);
  return found;
}

export function extractCardMetaFromStatusMax(
  response: unknown,
  isProduce: boolean,
  cardId: string,
): OfficialStatusMaxCardMeta | null {
  if (!response || typeof response !== 'object') return null;
  const rec = response as Record<string, unknown>;
  const body = (rec.body && typeof rec.body === 'object' ? rec.body : rec) as Record<string, unknown>;
  const card = (
    isProduce
      ? body.idol && typeof body.idol === 'object'
        ? body.idol
        : body
      : body.supportIdol && typeof body.supportIdol === 'object'
        ? body.supportIdol
        : body
  ) as Record<string, unknown>;

  const cardHash = String(card.hash ?? '').trim();
  const cardName = String(card.name ?? '').trim();
  const fields = isProduce
    ? ['produceIdolEvents', 'produceAfterEvents']
    : ['produceSupportIdolEvents'];

  const events: Array<{ eventId: string; title: string }> = [];
  const seen = new Set<string>();
  for (const field of fields) {
    const arr = card[field];
    if (!Array.isArray(arr)) continue;
    for (const ev of arr) {
      if (!ev || typeof ev !== 'object') continue;
      const evRec = ev as Record<string, unknown>;
      const eventId = String(evRec.id ?? evRec.eventId ?? '').trim();
      if (!/^\d{6,12}$/.test(eventId) || seen.has(eventId)) continue;
      seen.add(eventId);
      events.push({
        eventId,
        title: String(evRec.title ?? evRec.name ?? '').trim(),
      });
    }
  }

  if (!cardHash && !cardName && events.length === 0) return null;
  return { cardId, isProduce, cardHash, cardName, events };
}

async function fetchCardMetaFromStatusMax(
  apiClient: ApiClientLike | null | undefined,
  isProduce: boolean,
  cardId: string,
): Promise<OfficialStatusMaxCardMeta | null> {
  if (!apiClient || typeof apiClient.get !== 'function') return null;
  try {
    const endpoint = isProduce ? 'userIdols/statusMax' : 'userSupportIdols/statusMax';
    const query = isProduce ? { idolId: cardId } : { supportIdolId: cardId };
    const resp = await callWithTimeout(apiClient.get(endpoint, query), 10_000);
    return extractCardMetaFromStatusMax(resp, isProduce, cardId);
  } catch {
    return null;
  }
}

export async function fetchWithRetryAfter(
  win: Window,
  url: string,
  timeoutMs: number,
  signal?: AbortSignal,
  onLog?: (level: CollectLogLevel, text: string) => void,
): Promise<Response> {
  const resp = await fetchWithTimeout(win, url, timeoutMs, signal);
  if (resp.status !== 429 || signal?.aborted) return resp;
  const retryHeader = resp.headers.get('Retry-After');
  let delayMs = 3_000;
  if (retryHeader) {
    const secs = Number(retryHeader);
    if (Number.isFinite(secs) && secs > 0) {
      delayMs = Math.min(15_000, Math.max(1_000, secs * 1000));
    }
  }
  onLog?.('warn', `官服触发 HTTP 429 限流，退避 ${Math.round(delayMs / 1000)}s 后重试一次...`);
  await sleepMs(delayMs);
  if (signal?.aborted) throw new Error('Aborted');
  return fetchWithTimeout(win, url, timeoutMs, signal);
}

async function convertWebpToPngIfNeeded(
  win: Window,
  buf: ArrayBuffer,
  contentType: string,
): Promise<{ buf: ArrayBuffer; contentType: string }> {
  const view = new Uint8Array(buf, 0, Math.min(buf.byteLength, 12));
  const isPng =
    view.length >= 8 &&
    view[0] === 0x89 &&
    view[1] === 0x50 &&
    view[2] === 0x4e &&
    view[3] === 0x47;
  if (isPng) return { buf, contentType: 'image/png' };

  const isWebp =
    contentType.includes('webp') ||
    (view.length >= 12 &&
      view[0] === 0x52 &&
      view[1] === 0x49 &&
      view[2] === 0x46 &&
      view[3] === 0x46 &&
      view[8] === 0x57 &&
      view[9] === 0x45 &&
      view[10] === 0x42 &&
      view[11] === 0x50);
  if (!isWebp || typeof win.createImageBitmap !== 'function' || typeof document === 'undefined') {
    return { buf, contentType: contentType.startsWith('image/') ? contentType : 'image/png' };
  }
  try {
    const blob = new Blob([buf], { type: 'image/webp' });
    const bmp = await win.createImageBitmap(blob);
    const canvas = document.createElement('canvas');
    canvas.width = bmp.width;
    canvas.height = bmp.height;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      bmp.close();
      return { buf, contentType: 'image/webp' };
    }
    ctx.drawImage(bmp, 0, 0);
    bmp.close();
    const pngBlob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob((b) => resolve(b), 'image/png'),
    );
    if (!pngBlob) return { buf, contentType: 'image/webp' };
    return { buf: await pngBlob.arrayBuffer(), contentType: 'image/png' };
  } catch {
    return { buf, contentType: 'image/webp' };
  }
}

export function extractWhisperMetaFromStatusMax(
  response: unknown,
  supportIdolId: string,
): Map<string, WhisperVoiceApiTrackMeta> {
  const map = new Map<string, WhisperVoiceApiTrackMeta>();
  if (!response || typeof response !== 'object') return map;
  const rec = response as Record<string, unknown>;
  const body = (rec.body && typeof rec.body === 'object' ? rec.body : rec) as Record<string, unknown>;
  const supportIdol = (
    body.supportIdol && typeof body.supportIdol === 'object' ? body.supportIdol : body
  ) as Record<string, unknown>;

  const rawList = Array.isArray(supportIdol.idolWhisperVoices)
    ? supportIdol.idolWhisperVoices
    : Array.isArray(body.idolWhisperVoices)
      ? body.idolWhisperVoices
      : [];

  for (const item of rawList) {
    if (!item || typeof item !== 'object') continue;
    const it = item as Record<string, unknown>;
    const rawId = String(it.id ?? '').trim();
    if (!rawId) continue;
    const paddedId = /^\d+$/.test(rawId) ? rawId.padStart(12, '0') : rawId;
    const filename = `${paddedId}.m4a`;
    const voiceHash = String(it.voiceHash ?? '').trim();
    const title = String(it.title ?? it.name ?? '').trim();
    if (it.idolId && String(it.idolId).trim() && String(it.idolId).trim() !== supportIdolId) {
      continue;
    }
    map.set(filename.toLowerCase(), {
      id: paddedId,
      filename,
      voiceHash,
      title,
    });
  }
  return map;
}

async function fetchWhisperMetaFromGameApi(
  apiClient: ApiClientLike | null | undefined,
  supportIdolId: string,
): Promise<Map<string, WhisperVoiceApiTrackMeta>> {
  if (!apiClient || typeof apiClient.get !== 'function') return new Map();
  try {
    const resp = await callWithTimeout(
      apiClient.get('userSupportIdols/statusMax', { supportIdolId }),
      10_000,
    );
    return extractWhisperMetaFromStatusMax(resp, supportIdolId);
  } catch {
    return new Map();
  }
}

async function upsertWhisperTitlesToGateway(
  cfg: AssetGatewayConfig,
  supportIdolId: string,
  titles: Record<string, string>,
  signal?: AbortSignal,
): Promise<boolean> {
  if (Object.keys(titles).length === 0) return false;
  try {
    const res = await gmRequest({
      method: 'PUT',
      url: `${cfg.url}/api/whisper/${encodeURIComponent(supportIdolId)}/meta`,
      headers: {
        Authorization: `Bearer ${cfg.token}`,
        'Content-Type': 'application/json',
      },
      data: JSON.stringify({ titles }),
      timeout: 12_000,
      signal,
    });
    return res.status >= 200 && res.status < 300;
  } catch {
    return false;
  }
}

async function fetchExistingWhisperCardState(
  gatewayUrl: string,
  supportIdolId: string,
  signal?: AbortSignal,
): Promise<{ filenames: Set<string>; untitledCount: number }> {
  const filenames = new Set<string>();
  let untitledCount = 0;
  try {
    const res = await gmRequest({
      method: 'GET',
      url: `${gatewayUrl}/api/whisper/${encodeURIComponent(supportIdolId)}?_=${Date.now()}`,
      headers: { 'Cache-Control': 'no-cache' },
      timeout: 8_000,
      signal,
    });
    if (res.status === 200 && res.responseText) {
      const parsed = JSON.parse(res.responseText) as {
        tracks?: Array<{ filename?: string; title?: string }>;
      };
      for (const t of parsed.tracks ?? []) {
        if (!t?.filename) continue;
        filenames.add(t.filename.toLowerCase());
        const stem = t.filename.replace(/\.[^.]+$/, '');
        if (!t.title || t.title.trim() === stem) {
          untitledCount += 1;
        }
      }
    }
  } catch {
    // Fall back to empty set
  }
  return { filenames, untitledCount };
}

function isGachaPreviewClip(supportIdolId: string, filename: string): boolean {
  const stem = filename.replace(/\.[^.]+$/, '').toLowerCase();
  return stem === `${supportIdolId}00`.toLowerCase();
}

/**
 * Pulls S-card whisper audio files (`sounds/voice/whisper/<supportIdolId>/*.m4a`) directly
 * using the live browser `_enza_session` cookie + official `userSupportIdols/statusMax` voiceHash
 * and uploads missing tracks (plus official track titles) to R2.
 * When `supportIdolIds` is omitted, sweeps ALL whisper S cards found in `ASSET_MAP`.
 */
export async function syncWhisperVoicesToGateway(opts: {
  supportIdolIds?: readonly string[];
  cardHashes?: ReadonlyMap<string, string>;
  assetMap: AssetMapLike | null;
  requireFn: WebpackRequire | null;
  apiClient?: ApiClientLike | null;
  cfg?: AssetGatewayConfig;
  force?: boolean;
  signal?: AbortSignal;
  onLog?: (level: CollectLogLevel, text: string) => void;
  onProgress?: (msg: string, done?: number, total?: number) => void;
  onSummaryChange?: (summary: WhisperSyncSummary) => void;
}): Promise<WhisperSyncSummary> {
  const cfg = opts.cfg ?? readAssetGatewayConfig();
  if (!cfg.token) {
    throw new Error('请先配置自有资源网关 ADMIN_TOKEN');
  }

  const discovery = discoverWhisperAssetsInAssetMap(opts.assetMap);
  const targetIds =
    opts.supportIdolIds && opts.supportIdolIds.length > 0
      ? Array.from(new Set(opts.supportIdolIds.map((id) => id.trim()).filter(Boolean)))
      : Array.from(discovery.byCard.keys()).sort((a, b) =>
          b.localeCompare(a, undefined, { numeric: true }),
        );

  const summary: WhisperSyncSummary = {
    checkedCards: 0,
    checkedTracks: 0,
    uploadedTracks: 0,
    skippedTracks: 0,
    failedTracks: 0,
    missingCards: [],
  };

  if (targetIds.length === 0) {
    opts.onLog?.('info', '当前游戏资源清单未检测到耳语语音 S 卡。');
    return summary;
  }

  opts.onLog?.(
    'info',
    `全量检索到 ${targetIds.length} 张耳语 S 卡（清单共 ${discovery.totalTracks} 条音频），开始逐卡核验...`,
  );

  let totalPlannedTracks = targetIds.reduce(
    (acc, id) => acc + (discovery.byCard.get(id)?.length ?? 0),
    0,
  );
  const win = getPageWindow();

  for (const supportIdolId of targetIds) {
    if (opts.signal?.aborted) break;
    summary.checkedCards += 1;

    const assetTracks = discovery.byCard.get(supportIdolId) ?? [];
    const existingState = opts.force
      ? { filenames: new Set<string>(), untitledCount: 0 }
      : await fetchExistingWhisperCardState(cfg.url, supportIdolId, opts.signal);

    const nonPreviewAssetTracks = assetTracks.filter(
      (t) => !isGachaPreviewClip(supportIdolId, t.filename),
    );
    const allNonPreviewAlreadyInR2 =
      !opts.force &&
      nonPreviewAssetTracks.length > 0 &&
      nonPreviewAssetTracks.every((t) => existingState.filenames.has(t.filename.toLowerCase()));

    if (allNonPreviewAlreadyInR2 && existingState.untitledCount === 0) {
      summary.checkedTracks += assetTracks.length;
      summary.skippedTracks += nonPreviewAssetTracks.length;
      opts.onProgress?.(
        `耳语核验 (${summary.checkedCards}/${targetIds.length}) ${supportIdolId} 已全齐`,
        summary.checkedTracks,
        Math.max(1, totalPlannedTracks),
      );
      opts.onLog?.(
        'skip',
        `[${summary.checkedCards}/${targetIds.length}] 耳语卡 ${supportIdolId}（${nonPreviewAssetTracks.length} 轨）已全部在 R2，跳过`,
      );
      opts.onSummaryChange?.({ ...summary });
      continue;
    }

    // Fetch official per-track voiceHash & titles via game's authenticated API_CLIENT
    const apiMetaMap = await fetchWhisperMetaFromGameApi(opts.apiClient, supportIdolId);

    // Merge ASSET_MAP tracks with API tracks so tracks with voiceHash are always covered
    const trackByFile = new Map<string, WhisperTrackAsset>();
    for (const t of assetTracks) {
      trackByFile.set(t.filename.toLowerCase(), t);
    }
    for (const [key, meta] of apiMetaMap.entries()) {
      if (!trackByFile.has(key)) {
        const relPath = `sounds/voice/whisper/${supportIdolId}/${meta.filename}`;
        trackByFile.set(key, {
          supportIdolId,
          filename: meta.filename,
          relPath,
          rawAssetPath: relPath,
        });
      }
    }

    const tracks = Array.from(trackByFile.values()).sort((a, b) =>
      a.filename.localeCompare(b.filename, undefined, { numeric: true, sensitivity: 'base' }),
    );
    if (tracks.length > assetTracks.length) {
      totalPlannedTracks += tracks.length - assetTracks.length;
    }

    if (tracks.length === 0) {
      summary.missingCards.push(supportIdolId);
      const sampleHint =
        discovery.diagnosticSamples.length > 0
          ? `（清单样例：${discovery.diagnosticSamples[0]}）`
          : '';
      opts.onLog?.(
        'warn',
        `耳语卡 ${supportIdolId} 未找到可采音轨（清单共含 ${discovery.byCard.size} 张耳语卡）${sampleHint}`,
      );
      opts.onSummaryChange?.({ ...summary });
      continue;
    }

    const hashCount = Array.from(apiMetaMap.values()).filter((m) => m.voiceHash).length;
    opts.onLog?.(
      'info',
      `[${summary.checkedCards}/${targetIds.length}] 耳语卡 ${supportIdolId} 发现 ${tracks.length} 条记录（正片 voiceHash ${hashCount} 轨），开始补采...`,
    );

    const titlesToSave: Record<string, string> = {};
    for (const meta of apiMetaMap.values()) {
      if (meta.title) titlesToSave[meta.filename] = meta.title;
    }

    let uploadedInCard = 0;

    for (const track of tracks) {
      if (opts.signal?.aborted) break;
      summary.checkedTracks += 1;
      opts.onProgress?.(
        `直采耳语 (${summary.checkedCards}/${targetIds.length}) ${supportIdolId}/${track.filename}`,
        summary.checkedTracks,
        Math.max(1, totalPlannedTracks),
      );

      const lowerFile = track.filename.toLowerCase();
      const trackMeta = apiMetaMap.get(lowerFile);

      // Ignore gacha-only preview clip (`<id>00.m4a`) when absent from official idolWhisperVoices
      if (!trackMeta && apiMetaMap.size > 0 && isGachaPreviewClip(supportIdolId, track.filename)) {
        opts.onLog?.('skip', `忽略卡池试听切片 ${track.filename}（非正片轨）`);
        continue;
      }

      if (!opts.force && existingState.filenames.has(lowerFile)) {
        summary.skippedTracks += 1;
        opts.onLog?.('skip', `耳语 ${track.relPath} 已在 R2，跳过`);
        opts.onSummaryChange?.({ ...summary });
        continue;
      }

      const voiceHash = trackMeta?.voiceHash || '';
      const cardHash = opts.cardHashes?.get(supportIdolId) || '';
      const urlCandidates: string[] = [];
      if (voiceHash) {
        const voiceUrl = buildOfficialAssetUrl(
          opts.assetMap,
          opts.requireFn,
          track.relPath,
          voiceHash,
        );
        if (voiceUrl) urlCandidates.push(voiceUrl);
      }
      if (cardHash && cardHash !== voiceHash) {
        const hashedUrl = buildOfficialAssetUrl(
          opts.assetMap,
          opts.requireFn,
          track.relPath,
          cardHash,
        );
        if (hashedUrl && !urlCandidates.includes(hashedUrl)) urlCandidates.push(hashedUrl);
      }
      const plainUrl = buildOfficialAssetUrl(opts.assetMap, opts.requireFn, track.relPath, '');
      if (plainUrl && !urlCandidates.includes(plainUrl)) urlCandidates.push(plainUrl);

      if (urlCandidates.length === 0) {
        summary.failedTracks += 1;
        opts.onLog?.('warn', `耳语 ${track.relPath} 加密地址未就绪`);
        opts.onSummaryChange?.({ ...summary });
        continue;
      }

      const t0 = Date.now();
      let downloadedBuf: ArrayBuffer | null = null;
      let contentType = guessAudioContentType(track.relPath);
      let lastErr = '';

      for (const officialUrl of urlCandidates) {
        if (opts.signal?.aborted) break;
        try {
          const resp = await fetchWithRetryAfter(win, officialUrl, 60_000, opts.signal, opts.onLog);
          if (!resp.ok) {
            lastErr = `官服 HTTP ${resp.status}`;
            continue;
          }
          const ct = (resp.headers.get('Content-Type') || '').toLowerCase();
          if (ct.includes('text/html')) {
            lastErr = '官服返回 HTML';
            continue;
          }
          const buf = await resp.arrayBuffer();
          if (!isLikelyAudioBuffer(buf)) {
            lastErr = `音频校验失败 (${buf.byteLength} B)`;
            continue;
          }
          downloadedBuf = buf;
          if (ct.startsWith('audio/')) contentType = ct;
          break;
        } catch (err) {
          lastErr = err instanceof Error ? err.message : String(err);
        }
      }

      if (!downloadedBuf) {
        summary.failedTracks += 1;
        opts.onLog?.('err', `耳语 ${track.relPath} 拉取失败：${lastErr || '未知错误'}`);
        opts.onSummaryChange?.({ ...summary });
        continue;
      }

      try {
        await uploadBinaryToGateway(
          cfg,
          track.relPath,
          downloadedBuf,
          contentType,
          opts.signal,
          90_000,
        );
        summary.uploadedTracks += 1;
        uploadedInCard += 1;
        const sizeMb = (downloadedBuf.byteLength / (1024 * 1024)).toFixed(2);
        opts.onLog?.(
          'ok',
          `已上传耳语 ${track.relPath} (${sizeMb} MB, ${Date.now() - t0}ms)`,
        );
        opts.onSummaryChange?.({ ...summary });
        await sleepMs(120);
      } catch (err) {
        summary.failedTracks += 1;
        opts.onLog?.(
          'err',
          `上传耳语 ${track.relPath} 失败：${err instanceof Error ? err.message : String(err)}`,
        );
        opts.onSummaryChange?.({ ...summary });
      }
    }

    // Upload official Japanese track titles metadata whenever new tracks uploaded or titles missing
    if (
      !opts.signal?.aborted &&
      Object.keys(titlesToSave).length > 0 &&
      (uploadedInCard > 0 || existingState.untitledCount > 0)
    ) {
      const metaOk = await upsertWhisperTitlesToGateway(cfg, supportIdolId, titlesToSave, opts.signal);
      if (metaOk) {
        opts.onLog?.(
          'ok',
          `已同步耳语卡 ${supportIdolId} 的 ${Object.keys(titlesToSave).length} 条官服轨目标题`,
        );
      }
    }
  }

  return summary;
}

async function fetchWithTimeout(
  win: Window,
  url: string,
  timeoutMs = 8_000,
  signal?: AbortSignal,
): Promise<Response> {
  if (signal?.aborted) throw new Error('Aborted');
  const controller = new AbortController();
  const onAbort = () => controller.abort();
  signal?.addEventListener('abort', onAbort, { once: true });
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await win.fetch(url, {
      credentials: 'include',
      cache: 'no-store',
      signal: controller.signal,
    });
  } finally {
    clearTimeout(timer);
    signal?.removeEventListener('abort', onAbort);
  }
}

export async function callWithTimeout<T>(promise: Promise<T>, timeoutMs = 8_000): Promise<T | null> {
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
  signal?: AbortSignal;
  onLog?: (level: CollectLogLevel, text: string) => void;
}): Promise<unknown[] | null> {
  if (opts.signal?.aborted) return null;
  const clean = opts.logicalPath
    .trim()
    .replace(/^\/+/, '')
    .replace(/^assets\/json\//, '')
    .replace(/^json\//, '');
  if (!clean || !clean.endsWith('.json')) return null;

  // Never request paths absent from ASSET_MAP (prevents 404s completely)
  if (opts.knownStories && !opts.knownStories.has(clean.toLowerCase())) {
    opts.onLog?.('skip', `剧情 ${clean} 不在当前游戏清单，跳过`);
    return null;
  }

  const win = getPageWindow();
  const officialUrl = buildOfficialAssetUrl(opts.assetMap, opts.requireFn, `json/${clean}`, '');
  let verifiedExists = false;
  if (officialUrl) {
    try {
      const resp = await fetchWithTimeout(win, officialUrl, 8_000, opts.signal);
      if (!resp.ok) {
        const hint = resp.status === 403 || resp.status === 404 ? '（官服维护期可能尚未放行该 CDN 文件）' : '';
        opts.onLog?.('warn', `剧情 ${clean} 官服 HTTP ${resp.status}${hint}`);
        return null;
      }
      verifiedExists = true;
      const text = await resp.text();
      const trimmed = text.replace(/^\uFEFF/, '').trimStart();
      if (trimmed.startsWith('[')) {
        const parsed = JSON.parse(trimmed) as unknown;
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      }
      if (typeof opts.scenarioModule?.decryptResource === 'function') {
        try {
          const dec = await callWithTimeout(
            Promise.resolve(opts.scenarioModule.decryptResource(text)),
            4_000,
          );
          const parsed = typeof dec === 'string' ? (JSON.parse(dec) as unknown) : dec;
          if (Array.isArray(parsed) && parsed.length > 0) return parsed;
        } catch {
          // Fall through to single muted rawScenarioLoad
        }
      }
    } catch (err) {
      opts.onLog?.('warn', `剧情 ${clean} 预拉取失败：${err instanceof Error ? err.message : String(err)}`);
      return null;
    }
  }

  // Step 2: Single muted rawScenarioLoad with strict 5s timeout (never 24s multi-retry)
  if (!opts.rawScenarioLoad || (!verifiedExists && officialUrl)) return null;

  const mod = opts.scenarioModule;
  const savedHandleError = mod?._handleError;
  if (mod && typeof savedHandleError === 'function') {
    mod._handleError = () => undefined;
  }
  try {
    const res = await callWithTimeout(opts.rawScenarioLoad(`assets/json/${clean}`), 5_000);
    if (Array.isArray(res) && res.length > 0) {
      return res;
    }
    opts.onLog?.('warn', `剧情 ${clean} 解密超时或返回空`);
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
  signal?: AbortSignal;
  onLog?: (level: CollectLogLevel, text: string) => void;
}): Promise<'uploaded' | 'skipped' | 'failed'> {
  if (opts.signal?.aborted) return 'skipped';
  const clean = opts.logicalPath
    .trim()
    .replace(/^\/+/, '')
    .replace(/^assets\/json\//, '')
    .replace(/^json\//, '');
  const relPath = `json/${clean}`;
  if (await existsInGatewayR2(opts.cfg.url, relPath, opts.signal)) {
    opts.onLog?.('skip', `${relPath} 已在 R2，跳过`);
    return 'skipped';
  }
  const t0 = Date.now();
  const items = await fetchRawOfficialStoryJson({
    logicalPath: clean,
    assetMap: opts.assetMap,
    requireFn: opts.requireFn,
    rawScenarioLoad: opts.rawScenarioLoad,
    scenarioModule: opts.scenarioModule,
    knownStories: opts.knownStories,
    signal: opts.signal,
    onLog: opts.onLog,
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
    timeout: 15_000,
    signal: opts.signal,
  });
  if (res.status >= 200 && res.status < 300) {
    opts.onLog?.('ok', `已上传 ${relPath} (${jsonText.length} B, ${Date.now() - t0}ms)`);
    return 'uploaded';
  }
  opts.onLog?.('err', `上传 ${relPath} 失败 (HTTP ${res.status})`);
  return 'failed';
}

/**
 * Pulls and decrypts missing official scenario JSONs for a batch of story paths (e.g. from Story Radar)
 * safely with AbortSignal cancellation, per-step logs, strict timeouts, and automatic R2 catalog registration
 * for newly discovered event/special stories.
 */
export async function syncOfficialStoriesToGateway(opts: {
  paths: readonly string[];
  assetMap: AssetMapLike | null;
  requireFn: WebpackRequire | null;
  rawScenarioLoad: RawScenarioLoader | null;
  scenarioModule?: ScenarioModuleLike | null;
  cfg?: AssetGatewayConfig;
  limit?: number;
  registerCatalog?: boolean;
  existingStoryPaths?: ReadonlySet<string>;
  signal?: AbortSignal;
  onLog?: (level: CollectLogLevel, text: string) => void;
  onProgress?: (msg: string, done?: number, total?: number) => void;
}): Promise<OfficialStoryBatchSummary> {
  const cfg = opts.cfg ?? readAssetGatewayConfig();
  if (!cfg.token) {
    throw new Error('请先配置自有资源网关 ADMIN_TOKEN');
  }

  const knownStories = buildKnownStorySet(opts.assetMap);
  const unique = Array.from(new Set(opts.paths.filter(Boolean))).slice(0, opts.limit ?? 80);
  const summary: OfficialStoryBatchSummary = {
    checked: 0,
    uploaded: 0,
    skipped: 0,
    failed: 0,
    upsertedCatalogEntries: 0,
  };
  const readyPaths: string[] = [];

  for (const storyPath of unique) {
    if (opts.signal?.aborted) break;
    summary.checked += 1;
    opts.onProgress?.(`直采雷达剧情 (${summary.checked}/${unique.length}) ${storyPath}`, summary.checked, unique.length);
    try {
      const outcome = await uploadStoryJsonIfMissing({
        cfg,
        logicalPath: storyPath,
        assetMap: opts.assetMap,
        requireFn: opts.requireFn,
        rawScenarioLoad: opts.rawScenarioLoad,
        scenarioModule: opts.scenarioModule,
        knownStories,
        signal: opts.signal,
        onLog: opts.onLog,
      });
      if (outcome === 'uploaded') {
        summary.uploaded += 1;
        readyPaths.push(storyPath);
        await sleepMs(150);
      } else if (outcome === 'skipped') {
        summary.skipped += 1;
        readyPaths.push(storyPath);
      } else {
        summary.failed += 1;
      }
    } catch (err) {
      summary.failed += 1;
      opts.onLog?.('err', `${storyPath} 异常：${err instanceof Error ? err.message : String(err)}`);
    }
  }

  if (!opts.signal?.aborted && summary.failed > 0 && summary.uploaded === 0) {
    opts.onLog?.(
      'warn',
      `本次雷达有 ${summary.failed} 话拉取/解密未成功；若游戏当前处于维护中，官服通常会在开服前后才放行新剧情文件。`,
    );
  }

  if (!opts.signal?.aborted && opts.registerCatalog !== false && readyPaths.length > 0) {
    let existingStoryPaths = opts.existingStoryPaths;
    if (!existingStoryPaths) {
      const snap = await fetchGatewayCatalogSnapshot(cfg.url, opts.signal);
      if (snap.loaded) existingStoryPaths = snap.existingStoryPaths;
    }
    if (existingStoryPaths) {
      const radarCatalogItems = buildRadarCatalogUpsertItems({
        readyPaths,
        existingStoryPaths,
      });
      if (radarCatalogItems.length > 0) {
        opts.onLog?.('info', `正在向 R2 自动登记 ${radarCatalogItems.length} 条雷达新卡/活动/特别剧情目录...`);
        try {
          const upsertRes = await gmRequest({
            method: 'POST',
            url: `${cfg.url}/api/catalog/upsert`,
            headers: {
              Authorization: `Bearer ${cfg.token}`,
              'Content-Type': 'application/json',
            },
            data: JSON.stringify({ items: radarCatalogItems }),
            timeout: 15_000,
            signal: opts.signal,
          });
          if (upsertRes.status >= 200 && upsertRes.status < 300) {
            let added = radarCatalogItems.length;
            try {
              const parsed = JSON.parse(upsertRes.responseText) as { added?: number };
              if (typeof parsed.added === 'number') added = parsed.added;
            } catch {
              // Keep default
            }
            summary.upsertedCatalogEntries = added;
            if (added > 0) {
              opts.onLog?.('ok', `已自动登记 ${added} 条雷达新卡/活动/特别剧情目录到 R2`);
            } else {
              opts.onLog?.('skip', `雷达新卡/活动/特别剧情目录均已在 R2`);
            }
          } else {
            opts.onLog?.('err', `雷达目录登记失败 (HTTP ${upsertRes.status})`);
          }
        } catch (err) {
          opts.onLog?.('err', `雷达目录登记异常：${err instanceof Error ? err.message : String(err)}`);
        }
      }
    }
  }

  return summary;
}

/**
 * Discovers missing new cards directly from official in-memory `ASSET_MAP` vs our R2 `/catalog`
 * (using official `API_CLIENT` statusMax for cardHash/name/events), with `api.shinycolors.moe`
 * kept strictly as an optional non-fatal metadata supplement. Pulls official card artwork,
 * dynamic intro MP4s, and raw decrypted story JSONs straight from official enza CDN.
 */
export async function syncRecentOfficialCardsToGateway(opts: {
  assetMap: AssetMapLike | null;
  requireFn: WebpackRequire | null;
  apiClient?: ApiClientLike | null;
  rawScenarioLoad?: RawScenarioLoader | null;
  scenarioModule?: ScenarioModuleLike | null;
  radarNewEntries?: readonly RadarStoryEntry[];
  cfg?: AssetGatewayConfig;
  limit?: number;
  officialLimit?: number;
  signal?: AbortSignal;
  onLog?: (level: CollectLogLevel, text: string) => void;
  onProgress?: (msg: string, done?: number, total?: number) => void;
  onSummaryChange?: (summary: OfficialCardSyncSummary) => void;
}): Promise<OfficialCardSyncSummary & { catalogSnapshot?: GatewayCatalogSnapshot }> {
  const cfg = opts.cfg ?? readAssetGatewayConfig();
  if (!cfg.token) {
    throw new Error('请先配置自有资源网关 ADMIN_TOKEN');
  }

  opts.onProgress?.('正在比对官服 ASSET_MAP 与自有 R2 目录...', 0, 1);
  const catalogSnap = await fetchGatewayCatalogSnapshot(cfg.url, opts.signal);
  if (catalogSnap.loaded) {
    opts.onLog?.(
      'info',
      `已加载自有网关目录快照：已有卡片 ${catalogSnap.existingCardIds.size} 张｜剧情 ${catalogSnap.existingStoryPaths.size} 话`,
    );
  } else {
    opts.onLog?.('warn', '拉取自有网关 /catalog 失败，将跳过 ASSET_MAP 全量差集比对');
  }

  // 1. Read-only ASSET_MAP diff (informational only — NEVER blind-query API_CLIENT statusMax
  //    on unverified ASSET_MAP IDs because preloaded unreleased cards trigger official error 1180!)
  const assetMapDiff: OfficialNewCardCandidate[] =
    catalogSnap.loaded && opts.assetMap && typeof opts.assetMap.getUrls === 'function'
      ? selectOfficialNewCardCandidates({
          discovered: discoverCardIdsFromUrls(opts.assetMap.getUrls()),
          existingCardIds: catalogSnap.existingCardIds,
          radarNewEntries: opts.radarNewEntries,
          limit: opts.officialLimit ?? 20,
        })
      : [];

  // 2. Safe primary source: live already-released cards passively observed from in-game API responses
  //    (gacha / card preview statusMax / album — zero extra sensitive API requests, zero 1180 risk!)
  const observedCards = getObservedOfficialCards()
    .filter((c) => !catalogSnap.loaded || !catalogSnap.existingCardIds.has(c.cardId))
    .slice(0, opts.officialLimit ?? 20);

  if (observedCards.length > 0) {
    opts.onLog?.(
      'info',
      `已无感捕获 ${observedCards.length} 张游戏内已开池新卡元数据（免主动探测，零 1180 风险）`,
    );
  }
  if (assetMapDiff.length > 0) {
    const radarMatched = assetMapDiff.filter((c) => c.matchedRadar).length;
    opts.onLog?.(
      'info',
      `官服 ASSET_MAP 检测到 ${assetMapDiff.length} 张未入库卡${radarMatched > 0 ? `（含 ${radarMatched} 张匹配雷达角色）` : ''}；为防未开池预载卡触发官服 1180 弹窗，不主动盲查接口——点进游戏抽卡/新卡详情页即可自动捕获。`,
    );
  } else if (catalogSnap.loaded) {
    opts.onLog?.('info', '纯官服 ASSET_MAP 与 R2 目录比对无新增未入库卡片');
  }

  // 3. Optional non-fatal supplement: api.shinycolors.moe/info/recentUpdate
  let datasiteCards: RecentCardItem[] = [];
  if (!opts.signal?.aborted) {
    opts.onLog?.('info', '正在拉取辅助资料站近期卡片补充元数据 (api.shinycolors.moe，可选)...');
    try {
      const recentRes = await gmRequest({
        method: 'GET',
        url: `${DATASITE_API_ROOT}/info/recentUpdate`,
        timeout: 10_000,
        signal: opts.signal,
      });
      if (recentRes.status === 200) {
        const recentRaw = JSON.parse(recentRes.responseText) as unknown;
        datasiteCards = (Array.isArray(recentRaw) ? recentRaw : []).slice(
          0,
          opts.limit ?? 8,
        ) as RecentCardItem[];
      } else {
        opts.onLog?.('warn', `资料站 recentUpdate 返回 HTTP ${recentRes.status}，已跳过（不影响官服直采）`);
      }
    } catch (err) {
      opts.onLog?.(
        'warn',
        `资料站 recentUpdate 暂不可达（${err instanceof Error ? err.message : String(err)}），继续直采`,
      );
    }
  }

  const datasiteById = new Map<string, RecentCardItem>();
  for (const dc of datasiteCards) {
    const id = String(dc.enzaId || '').trim();
    if (/^[12]\d{9}$/.test(id)) datasiteById.set(id, dc);
  }

  interface UnifiedCardTask {
    enzaId: string;
    isProduce: boolean;
    rawType: string;
    source: 'observed' | 'datasite';
    observed?: OfficialStatusMaxCardMeta;
    datasite?: RecentCardItem;
  }

  const tasks: UnifiedCardTask[] = [];
  const seenCardIds = new Set<string>();

  for (const obs of observedCards) {
    if (seenCardIds.has(obs.cardId)) continue;
    seenCardIds.add(obs.cardId);
    const ds = datasiteById.get(obs.cardId);
    tasks.push({
      enzaId: obs.cardId,
      isProduce: obs.isProduce,
      rawType: ds?.cardType || (obs.isProduce ? 'P_LIVE' : 'S_LIVE'),
      source: 'observed',
      observed: obs,
      datasite: ds,
    });
  }

  for (const dc of datasiteCards) {
    const enzaId = String(dc.enzaId || '').trim();
    const rawType = String(dc.cardType || '');
    const isProduce = rawType.startsWith('P_');
    const isSupport = rawType.startsWith('S_');
    if ((!isProduce && !isSupport) || !/^\d{6,12}$/.test(enzaId) || seenCardIds.has(enzaId)) continue;
    seenCardIds.add(enzaId);
    tasks.push({
      enzaId,
      isProduce,
      rawType,
      source: 'datasite',
      datasite: dc,
    });
  }

  opts.onLog?.('info', `本次待核验卡片共 ${tasks.length} 张（无感捕获 ${observedCards.length} 张），开始逐卡直采...`);
  const knownStories = buildKnownStorySet(opts.assetMap);

  const summary: OfficialCardSyncSummary = {
    checkedCards: 0,
    uploadedImages: 0,
    skippedImages: 0,
    uploadedStories: 0,
    skippedStories: 0,
    uploadedWhispers: 0,
    skippedWhispers: 0,
    failedWhispers: 0,
    upsertedCatalogEntries: 0,
    failedCards: 0,
  };

  const catalogItems: CatalogUpsertItem[] = [];
  const win = getPageWindow();

  for (const task of tasks) {
    if (opts.signal?.aborted) break;
    const { enzaId, isProduce, rawType, source, observed, datasite } = task;

    summary.checkedCards += 1;
    let cardHash = String(observed?.cardHash || datasite?.cardHash || '').trim();
    let statusMaxMeta: OfficialStatusMaxCardMeta | null = observed ?? null;

    // Only call statusMax when a card is ALREADY confirmed released (observed live or on datasite)
    // AND missing cardHash/events — never blind-probe unreleased ASSET_MAP IDs!
    if ((!cardHash || (source === 'observed' && statusMaxMeta && statusMaxMeta.events.length === 0)) && opts.apiClient) {
      const fetched = await fetchCardMetaFromStatusMax(opts.apiClient, isProduce, enzaId);
      if (fetched?.cardHash) {
        cardHash = fetched.cardHash;
        statusMaxMeta = fetched;
        opts.onLog?.(
          'info',
          `通过官服 statusMax 补齐已开池卡 ${enzaId}${fetched.cardName ? ` ${fetched.cardName}` : ''}（话数 ${fetched.events.length}）`,
        );
      }
    }

    const label = statusMaxMeta?.cardName || datasite?.cardName || enzaId;
    opts.onProgress?.(`直采新卡 (${summary.checkedCards}/${tasks.length}) ${label}`, summary.checkedCards, tasks.length);
    opts.onLog?.('info', `[${summary.checkedCards}/${tasks.length}] 检查 ${rawType} ${label} (${enzaId})`);

    const artRelPaths = isProduce
      ? [
          `images/content/idols/icon/${enzaId}.png`,
          `images/content/idols/card/${enzaId}.jpg`,
          `images/content/idols/fes_card/${enzaId}.jpg`,
        ]
      : [
          `images/content/support_idols/icon/${enzaId}.png`,
          `images/content/support_idols/card/${enzaId}.jpg`,
        ];

    let cardHadErr = false;
    for (const relPath of artRelPaths) {
      if (opts.signal?.aborted) break;
      const isIcon = relPath.includes('/icon/');
      if (await existsInGatewayR2(cfg.url, relPath, opts.signal)) {
        summary.skippedImages += 1;
        opts.onLog?.('skip', `卡图 ${relPath} 已在 R2`);
        opts.onSummaryChange?.({ ...summary });
        continue;
      }
      if (!cardHash) {
        opts.onLog?.('warn', `卡图 ${relPath} 缺少 cardHash，跳过`);
        continue;
      }

      const candidatePaths = isIcon ? [relPath, relPath.replace(/\.png$/i, '.webp')] : [relPath];
      const t0 = Date.now();
      let uploaded = false;
      let lastStatus = 0;

      for (const candPath of candidatePaths) {
        if (opts.signal?.aborted) break;
        const officialUrl = buildOfficialAssetUrl(opts.assetMap, opts.requireFn, candPath, cardHash);
        if (!officialUrl) continue;
        try {
          const resp = await fetchWithRetryAfter(win, officialUrl, 12_000, opts.signal, opts.onLog);
          lastStatus = resp.status;
          if (!resp.ok) continue;
          const ct = (resp.headers.get('Content-Type') || (isIcon ? 'image/png' : 'image/jpeg')).toLowerCase();
          if (ct.includes('text/html')) continue;
          const rawBuf = await resp.arrayBuffer();
          if (rawBuf.byteLength < (isIcon ? 64 : 512)) continue;
          const finalPayload = isIcon
            ? await convertWebpToPngIfNeeded(win, rawBuf, ct)
            : { buf: rawBuf, contentType: ct.startsWith('image/') ? ct : 'image/jpeg' };
          await uploadBinaryToGateway(
            cfg,
            relPath,
            finalPayload.buf,
            finalPayload.contentType,
            opts.signal,
          );
          summary.uploadedImages += 1;
          opts.onLog?.(
            'ok',
            `已上传${isIcon ? '图标' : '卡图'} ${relPath} (${Math.round(finalPayload.buf.byteLength / 1024)} KB, ${Date.now() - t0}ms)`,
          );
          opts.onSummaryChange?.({ ...summary });
          uploaded = true;
          break;
        } catch (err) {
          cardHadErr = true;
          opts.onLog?.('err', `卡图 ${relPath} 失败：${err instanceof Error ? err.message : String(err)}`);
          break;
        }
      }

      if (!uploaded && !cardHadErr && lastStatus > 0) {
        opts.onLog?.('warn', `卡图 ${relPath} 官服 HTTP ${lastStatus}`);
      }
    }

    // For Produce cards, also collect dynamic card intro MP4 (`movies/idols/card/<id>.mp4`) if missing in R2
    if (!opts.signal?.aborted && isProduce && cardHash) {
      const movieRel = `movies/idols/card/${enzaId}.mp4`;
      if (await existsInGatewayR2(cfg.url, movieRel, opts.signal)) {
        summary.skippedImages += 1;
        opts.onLog?.('skip', `动态卡面 ${movieRel} 已在 R2`);
      } else {
        const movieUrl = buildOfficialAssetUrl(opts.assetMap, opts.requireFn, movieRel, cardHash);
        if (movieUrl) {
          const t0 = Date.now();
          try {
            const resp = await fetchWithRetryAfter(win, movieUrl, 60_000, opts.signal, opts.onLog);
            if (resp.ok) {
              const ct = (resp.headers.get('Content-Type') || 'video/mp4').toLowerCase();
              if (!ct.includes('text/html')) {
                const buf = await resp.arrayBuffer();
                if (isLikelyAudioBuffer(buf)) {
                  await uploadBinaryToGateway(
                    cfg,
                    movieRel,
                    buf,
                    ct.startsWith('video/') ? ct : 'video/mp4',
                    opts.signal,
                    90_000,
                  );
                  summary.uploadedImages += 1;
                  opts.onLog?.(
                    'ok',
                    `已上传动态卡面 ${movieRel} (${(buf.byteLength / (1024 * 1024)).toFixed(2)} MB, ${Date.now() - t0}ms)`,
                  );
                  opts.onSummaryChange?.({ ...summary });
                }
              }
            }
          } catch (err) {
            opts.onLog?.('warn', `动态卡面 ${movieRel} 跳过：${err instanceof Error ? err.message : String(err)}`);
          }
        }
      }
    }

    if (opts.signal?.aborted) break;

    // Build episode list: prefer official statusMax events first; fall back to datasite detail if needed
    let comms: Array<{ name: string; title: string; jsonPath: string }> = [];
    let resolvedCardName = statusMaxMeta?.cardName || String(datasite?.cardName || '').trim();

    if (statusMaxMeta && statusMaxMeta.events.length > 0) {
      comms = statusMaxMeta.events.map((ev, idx) => ({
        name: `第${idx + 1}話`,
        title: ev.title,
        jsonPath: `produce_events/${ev.eventId}.json`,
      }));
    } else if (datasite?.cardUuid) {
      try {
        const epEndpoint = isProduce ? 'pCardInfo' : 'sCardInfo';
        const epField = isProduce ? 'cardIdolEvents' : 'cardSupportEvents';
        const detailRes = await gmRequest({
          method: 'GET',
          url: `${DATASITE_API_ROOT}/info/${epEndpoint}?cardId=${encodeURIComponent(datasite.cardUuid)}`,
          timeout: 10_000,
          signal: opts.signal,
        });
        if (detailRes.status === 200) {
          const detail = JSON.parse(detailRes.responseText) as Record<string, unknown>;
          const events = (Array.isArray(detail[epField]) ? detail[epField] : []) as CardEventItem[];
          comms = events
            .filter((ev) => ev && ev.eventId)
            .map((ev, idx) => ({
              name: `第${idx + 1}話`,
              title: String(ev.eventTitle || ev.eventName || ''),
              jsonPath: `produce_events/${String(ev.eventId)}.json`,
            }));
          if (!resolvedCardName && typeof detail.cardName === 'string') {
            resolvedCardName = detail.cardName.trim();
          }
        }
      } catch (err) {
        cardHadErr = true;
        opts.onLog?.('warn', `卡片详情 ${label} 拉取失败：${err instanceof Error ? err.message : String(err)}`);
      }
    }

    if (resolvedCardName || comms.length > 0 || (source === 'observed' && cardHash)) {
      const thumb = isProduce
        ? `images/content/idols/icon/${enzaId}.png`
        : `images/content/support_idols/icon/${enzaId}.png`;
      const charId = datasite?.idolId
        ? String(datasite.idolId)
        : deriveCharacterIdFromCardId(enzaId);
      const openAt = dateStrToUnix(datasite?.releaseDate) ?? Math.floor(Date.now() / 1000);
      catalogItems.push({
        group: isProduce ? 'produceIdolEvents' : 'supportIdolEvents',
        entry: {
          thumb,
          characterId: charId,
          openAt,
          name: resolvedCardName || enzaId,
          communications: comms,
        },
      });

      for (const comm of comms) {
        if (opts.signal?.aborted) break;
        try {
          const outcome = await uploadStoryJsonIfMissing({
            cfg,
            logicalPath: comm.jsonPath,
            assetMap: opts.assetMap,
            requireFn: opts.requireFn,
            rawScenarioLoad: opts.rawScenarioLoad,
            scenarioModule: opts.scenarioModule,
            knownStories,
            signal: opts.signal,
            onLog: opts.onLog,
          });
          if (outcome === 'uploaded') {
            summary.uploadedStories += 1;
            opts.onSummaryChange?.({ ...summary });
            await sleepMs(120);
          } else if (outcome === 'skipped') {
            summary.skippedStories += 1;
            opts.onSummaryChange?.({ ...summary });
          }
        } catch (err) {
          opts.onLog?.('err', `剧情 ${comm.jsonPath} 异常：${err instanceof Error ? err.message : String(err)}`);
        }
      }
    }

    if (cardHadErr) {
      summary.failedCards += 1;
      opts.onSummaryChange?.({ ...summary });
    }
  }

  if (!opts.signal?.aborted && catalogItems.length > 0) {
    opts.onLog?.('info', `正在核验 ${catalogItems.length} 条新卡目录元数据...`);
    try {
      const upsertRes = await gmRequest({
        method: 'POST',
        url: `${cfg.url}/api/catalog/upsert`,
        headers: {
          Authorization: `Bearer ${cfg.token}`,
          'Content-Type': 'application/json',
        },
        data: JSON.stringify({ items: catalogItems }),
        timeout: 15_000,
        signal: opts.signal,
      });
      if (upsertRes.status >= 200 && upsertRes.status < 300) {
        for (const item of catalogItems) {
          const commsList = item.entry.communications;
          if (Array.isArray(commsList)) {
            for (const c of commsList) {
              const jp = typeof (c as { jsonPath?: unknown })?.jsonPath === 'string'
                ? ((c as { jsonPath: string }).jsonPath)
                : '';
              if (jp) catalogSnap.existingStoryPaths.add(jp.toLowerCase());
            }
          }
        }
        let added = catalogItems.length;
        let changed = true;
        try {
          const parsed = JSON.parse(upsertRes.responseText) as { added?: number; changed?: boolean };
          if (typeof parsed.added === 'number') added = parsed.added;
          if (typeof parsed.changed === 'boolean') changed = parsed.changed;
        } catch {
          // Keep defaults
        }
        summary.upsertedCatalogEntries = added;
        if (added > 0) {
          opts.onLog?.('ok', `已新增登记 ${added} 条新卡目录到 R2`);
        } else if (changed) {
          opts.onLog?.('ok', `已更新 ${catalogItems.length} 条已有卡片目录元数据`);
        } else {
          opts.onLog?.('skip', `${catalogItems.length} 条卡片目录均已在 R2，无需重复写入`);
        }
        opts.onSummaryChange?.({ ...summary });
      } else {
        opts.onLog?.('err', `目录登记失败 (HTTP ${upsertRes.status})`);
      }
    } catch (err) {
      opts.onLog?.('err', `目录登记异常：${err instanceof Error ? err.message : String(err)}`);
    }
  }

  return { ...summary, catalogSnapshot: catalogSnap };
}

// ---------------------------------------------------------------------------
// Static voice-bubble JSON discovery (account-independent files from ASSET_MAP)
// e.g. `sounds/json/prelude_mypage_voices/002/mypage_comments.json`
// ---------------------------------------------------------------------------

const STATIC_VOICE_JSON_PATH_RE = /(?:^|\/)((?:sounds\/)?json\/(?:[^/?#]+\/)*[^/?#]+\.json)$/i;

export interface StaticVoiceJsonSyncSummary {
  checked: number;
  uploaded: number;
  skipped: number;
  failed: number;
  paths: string[];
}

export function discoverStaticVoiceJsonsFromUrls(urls: readonly unknown[]): string[] {
  const out = new Set<string>();
  for (const raw of urls) {
    if (typeof raw !== 'string' || !raw) continue;
    const cleaned = raw.replace(/\\/g, '/').replace(/[?#].*$/, '');
    const m = cleaned.match(STATIC_VOICE_JSON_PATH_RE);
    if (!m) continue;
    const relPath = m[1];
    const probe = relPath.replace(/communications?/gi, '');
    if (!/(comment|voice|conversation)/i.test(probe)) continue;
    out.add(relPath);
  }
  return Array.from(out).sort();
}

export async function syncStaticVoiceJsonsToGateway(opts: {
  assetMap: AssetMapLike | null;
  requireFn: WebpackRequire | null;
  scenarioModule?: ScenarioModuleLike | null;
  cfg?: AssetGatewayConfig;
  signal?: AbortSignal;
  onLog?: (level: CollectLogLevel, text: string) => void;
  onProgress?: (msg: string, done?: number, total?: number) => void;
  onSummaryChange?: (summary: StaticVoiceJsonSyncSummary) => void;
}): Promise<StaticVoiceJsonSyncSummary> {
  const cfg = opts.cfg ?? readAssetGatewayConfig();
  const summary: StaticVoiceJsonSyncSummary = { checked: 0, uploaded: 0, skipped: 0, failed: 0, paths: [] };
  if (!cfg.token) throw new Error('请先配置自有资源网关 ADMIN_TOKEN');
  const urls = opts.assetMap && typeof opts.assetMap.getUrls === 'function' ? opts.assetMap.getUrls() : [];
  const paths = discoverStaticVoiceJsonsFromUrls(Array.isArray(urls) ? urls : []);
  summary.paths = paths;
  if (paths.length === 0) {
    opts.onLog?.('info', '当前游戏资源清单未发现静态语音 JSON。');
    return summary;
  }
  opts.onLog?.('info', `发现 ${paths.length} 个静态语音 JSON，样例：${paths.slice(0, 3).join(' | ')}`);
  const win = getPageWindow();

  for (const relPath of paths) {
    if (opts.signal?.aborted) break;
    summary.checked += 1;
    opts.onProgress?.(`语音JSON ${summary.checked}/${paths.length}`, summary.checked, paths.length);
    if (await existsInGatewayR2(cfg.url, relPath, opts.signal)) {
      summary.skipped += 1;
      opts.onSummaryChange?.({ ...summary });
      continue;
    }
    const officialUrl = buildOfficialAssetUrl(opts.assetMap, opts.requireFn, relPath, '');
    if (!officialUrl) {
      summary.failed += 1;
      opts.onLog?.('warn', `语音JSON ${relPath} 加密地址未就绪`);
      continue;
    }
    try {
      const resp = await fetchWithRetryAfter(win, officialUrl, 15_000, opts.signal, opts.onLog);
      if (!resp.ok) {
        summary.failed += 1;
        opts.onLog?.('err', `语音JSON ${relPath} 官服 HTTP ${resp.status}`);
        continue;
      }
      let text = (await resp.text()).replace(/^\uFEFF/, '');
      let trimmed = text.trimStart();
      if (!trimmed.startsWith('[') && !trimmed.startsWith('{')) {
        if (typeof opts.scenarioModule?.decryptResource === 'function') {
          const dec = await callWithTimeout(Promise.resolve(opts.scenarioModule.decryptResource(text)), 4_000);
          text = typeof dec === 'string' ? dec : dec ? JSON.stringify(dec) : '';
          trimmed = text.trimStart();
        }
      }
      if (!trimmed.startsWith('[') && !trimmed.startsWith('{')) {
        summary.failed += 1;
        opts.onLog?.('err', `语音JSON ${relPath} 解析失败（非 JSON）`);
        continue;
      }
      JSON.parse(trimmed);
      const buf = new TextEncoder().encode(trimmed).buffer as ArrayBuffer;
      await uploadBinaryToGateway(cfg, relPath, buf, 'application/json; charset=utf-8', opts.signal, 20_000);
      summary.uploaded += 1;
      opts.onLog?.('ok', `已上传语音JSON ${relPath} (${buf.byteLength} B)`);
      await sleepMs(120);
    } catch (err) {
      summary.failed += 1;
      opts.onLog?.('err', `语音JSON ${relPath} 异常：${err instanceof Error ? err.message : String(err)}`);
    }
    opts.onSummaryChange?.({ ...summary });
  }
  return summary;
}

// ---------------------------------------------------------------------------
// Character album voice audio collector (read-only POST characterAlbums/characters/{id})
// Mirrors client getVoicePath() 3-branch mapping & ftyp MP4 audio verification.
// ---------------------------------------------------------------------------

/** Hardcoded character IDs from public-ui.js that load prelude mypage_comments.json. */
export const ALBUM_PRELUDE_COMMENT_CHARACTER_IDS: ReadonlySet<number> = new Set([
  1, 4, 12, 13, 14, 16, 18, 19, 20, 21, 25, 26,
]);

export const ALBUM_CHARACTER_IDS: readonly number[] = Array.from({ length: 28 }, (_, i) => i + 1);

const ALBUM_VOICE_ASSET_RE =
  /(?:^|\/)(sounds\/voice\/(?:characters|idols|support_idols)\/[^/?#]+\/[^/?#]+\.m4a)$/i;
const ALBUM_IDOL_VOICE_RE = /^(?:gasha$|letter$|mypage_idol_talking_|awake_step_)/i;
const ALBUM_SUPPORT_VOICE_RE = /^(?:mypage_support_idol_talking_|letter$)/i;

export interface AlbumVoiceRecord {
  voiceId: string;
  voice: string;
  title: string;
  voiceType: string;
  isReleased: boolean;
  idolId?: string;
  supportIdolId?: string;
  characterTrustLevelComment?: string;
  source: 'api' | 'prelude_comment';
}

export interface AlbumVoicePlanItem extends AlbumVoiceRecord {
  characterId: number;
  relPath: string;
}

export interface AlbumVoicePlanResult {
  totalVoices: number;
  audioCount: number;
  lockedCount: number;
  homeCount: number;
  homeLockedCount: number;
  trustCommentsCount: number;
  planned: AlbumVoicePlanItem[];
}

export interface AlbumVoiceSyncSummary {
  checkedCharacters: number;
  checkedTracks: number;
  uploadedTracks: number;
  r2HitTracks: number;
  fallbackArchivedTracks: number;
  skippedTracks: number;
  missingInAssetMap: number;
  failedTracks: number;
  failedCharacters: number;
  items: AlbumVoicePlanItem[];
}

/**
 * Validates that a downloaded `.m4a` buffer is decompressed ISO BMFF (`ftyp` at offset 4)
 * and rejects HTML, JSON, or raw gzip payloads (`1f 8b`).
 */
export function isLikelyMp4AudioBuffer(buf: ArrayBuffer): boolean {
  if (buf.byteLength < 16) return false;
  const view = new Uint8Array(buf, 0, Math.min(buf.byteLength, 64));
  // Reject raw gzip (0x1f 0x8b) and text responses (`<`, `{`, `[`)
  if (view[0] === 0x1f && view[1] === 0x8b) return false;
  let pos = 0;
  while (
    pos < view.length &&
    (view[pos] === 0x20 || view[pos] === 0x09 || view[pos] === 0x0a || view[pos] === 0x0d)
  ) {
    pos += 1;
  }
  const first = view[pos] ?? 0;
  if (first === 0x3c || first === 0x7b || first === 0x5b) return false;
  // ISO BMFF / M4A magic: bytes 4..7 == 'ftyp'
  return view[4] === 0x66 && view[5] === 0x74 && view[6] === 0x79 && view[7] === 0x70;
}

/** Parses optional comma/space-separated character IDs (1..28); empty string means all 28. */
export function parseAlbumCharacterIdsInput(raw: string): number[] | null {
  const trimmed = raw.trim();
  if (!trimmed) return [...ALBUM_CHARACTER_IDS];
  const tokens = trimmed.split(/[\s,，]+/).filter(Boolean);
  const out: number[] = [];
  const seen = new Set<number>();
  for (const tok of tokens) {
    if (!/^\d{1,3}$/.test(tok)) return null;
    const id = Number.parseInt(tok, 10);
    if (id < 1 || id > 28) return null;
    if (!seen.has(id)) {
      seen.add(id);
      out.push(id);
    }
  }
  return out.length > 0 ? out : null;
}

/**
 * Exact 3-branch port of frontend `getVoicePath()` / `createVoicePath()`:
 *   1. `^gasha$`, `^letter$`, `^mypage_idol_talking_`, `^awake_step_` -> `idols/{idolId}/{voice}.m4a`
 *   2. else `^mypage_support_idol_talking_`, `^letter$` -> `support_idols/{supportIdolId}/{voice}.m4a`
 *   3. else -> `characters/{pad3(characterId)}/{voice}.m4a`
 */
export function resolveAlbumVoiceRelPath(
  entry: Pick<AlbumVoiceRecord, 'voice' | 'idolId' | 'supportIdolId'>,
  mergedVoices: ReadonlyArray<Pick<AlbumVoiceRecord, 'voice' | 'idolId' | 'supportIdolId'>>,
  characterId: number,
): string | null {
  const rawVoice = (entry.voice ?? '').trim();
  if (!rawVoice) return null;
  const cleanVoice = rawVoice.replace(/\.m4a$/i, '');
  if (!cleanVoice || /[\\/]/.test(cleanVoice)) return null;

  if (ALBUM_IDOL_VOICE_RE.test(cleanVoice)) {
    const matchIdol =
      (entry.idolId && entry.idolId.trim()) ||
      mergedVoices.find((v) => (v.voice ?? '').trim() === rawVoice && v.idolId?.trim())?.idolId?.trim() ||
      '';
    if (matchIdol) return `sounds/voice/idols/${matchIdol}/${cleanVoice}.m4a`;
  }

  if (ALBUM_SUPPORT_VOICE_RE.test(cleanVoice)) {
    const matchSupport =
      (entry.supportIdolId && entry.supportIdolId.trim()) ||
      mergedVoices
        .find((v) => (v.voice ?? '').trim() === rawVoice && v.supportIdolId?.trim())
        ?.supportIdolId?.trim() ||
      '';
    if (matchSupport) return `sounds/voice/support_idols/${matchSupport}/${cleanVoice}.m4a`;
  }

  const pad3 = String(characterId).padStart(3, '0');
  return `sounds/voice/characters/${pad3}/${cleanVoice}.m4a`;
}

function unwrapAlbumResponseBody(response: unknown): Record<string, unknown> | null {
  if (!response || typeof response !== 'object') return null;
  const rec = response as Record<string, unknown>;
  if (rec.body && typeof rec.body === 'object' && !Array.isArray(rec.body)) {
    return rec.body as Record<string, unknown>;
  }
  return rec;
}

function toOptionalId(val: unknown): string | undefined {
  if (val === undefined || val === null) return undefined;
  const s = String(val).trim();
  return s || undefined;
}

/**
 * Combines `characterAlbums/characters/{id}` response with optional prelude `mypage_comments.json`
 * entries, skips empty-`voice` placeholders, maps paths with the 3-branch rule, and dedupes.
 */
export function buildAlbumVoicePlan(
  response: unknown,
  characterId: number,
  preludeComments: readonly unknown[] = [],
  options?: { lockedOnly?: boolean; homeOnly?: boolean },
): AlbumVoicePlanResult | null {
  const body = unwrapAlbumResponseBody(response);
  if (!body || !Array.isArray(body.voices)) return null;
  if (body.id !== undefined && Number(body.id) !== characterId) return null;

  const lockedOnly = options?.lockedOnly !== false;
  const homeOnly = Boolean(options?.homeOnly);
  const mergedVoices: AlbumVoiceRecord[] = [];

  for (const item of body.voices) {
    if (!item || typeof item !== 'object') continue;
    const rec = item as Record<string, unknown>;
    const trustComment =
      typeof rec.characterTrustLevelComment === 'string' && rec.characterTrustLevelComment.trim()
        ? rec.characterTrustLevelComment.trim()
        : undefined;
    mergedVoices.push({
      voiceId: toOptionalId(rec.voiceId ?? rec.id) ?? '',
      voice: typeof rec.voice === 'string' ? rec.voice.trim() : '',
      title: typeof rec.title === 'string' ? rec.title.trim() : '',
      voiceType: typeof rec.voiceType === 'string' ? rec.voiceType.trim() : '',
      isReleased: Boolean(rec.isReleased),
      idolId: toOptionalId(rec.idolId),
      supportIdolId: toOptionalId(rec.supportIdolId),
      ...(trustComment ? { characterTrustLevelComment: trustComment } : {}),
      source: 'api',
    });
  }

  if (ALBUM_PRELUDE_COMMENT_CHARACTER_IDS.has(characterId) && Array.isArray(preludeComments)) {
    const costumes = Array.isArray(body.idolCostumes) ? body.idolCostumes : [];
    const preludeReleased = costumes.some((c) => {
      if (!c || typeof c !== 'object') return false;
      const rec = c as Record<string, unknown>;
      const charOk = rec.characterId === undefined || Number(rec.characterId) === characterId;
      return charOk && Boolean(rec.isPrelude) && Boolean(rec.isReleased);
    });

    for (const raw of preludeComments) {
      if (!raw || typeof raw !== 'object') continue;
      const rec = raw as Record<string, unknown>;
      const voice = typeof rec.voice === 'string' ? rec.voice.trim() : '';
      if (!voice) continue;
      mergedVoices.push({
        voiceId: toOptionalId(rec.id ?? rec.voiceId) ?? '',
        voice,
        title: typeof rec.voiceName === 'string' ? rec.voiceName.trim() : '',
        voiceType: 'home',
        isReleased: preludeReleased,
        idolId: toOptionalId(rec.idolId),
        supportIdolId: toOptionalId(rec.supportIdolId),
        source: 'prelude_comment',
      });
    }
  }

  const audioEntries = mergedVoices.filter((v) => v.voice.length > 0);
  const lockedEntries = audioEntries.filter((v) => !v.isReleased);
  const homeEntries = audioEntries.filter((v) => v.voiceType.toLowerCase() === 'home');
  const homeLockedEntries = homeEntries.filter((v) => !v.isReleased);
  const trustCommentsCount = mergedVoices.filter((v) => Boolean(v.characterTrustLevelComment)).length;
  let selected = lockedOnly ? lockedEntries : audioEntries;
  if (homeOnly) {
    selected = selected.filter((v) => v.voiceType.toLowerCase() === 'home');
  }

  const planned: AlbumVoicePlanItem[] = [];
  const seenPath = new Set<string>();
  for (const entry of selected) {
    const relPath = resolveAlbumVoiceRelPath(entry, mergedVoices, characterId);
    if (!relPath) continue;
    const dedupKey = relPath.toLowerCase();
    if (seenPath.has(dedupKey)) continue;
    seenPath.add(dedupKey);
    planned.push({ ...entry, characterId, relPath });
  }

  return {
    totalVoices: mergedVoices.length,
    audioCount: audioEntries.length,
    lockedCount: lockedEntries.length,
    homeCount: homeEntries.length,
    homeLockedCount: homeLockedEntries.length,
    trustCommentsCount,
    planned,
  };
}

function buildKnownAlbumVoiceSet(assetMap: AssetMapLike | null): Set<string> | null {
  if (!assetMap || typeof assetMap.getUrls !== 'function') return null;
  const urls = assetMap.getUrls();
  if (!Array.isArray(urls) || urls.length === 0) return null;
  const set = new Set<string>();
  for (const raw of urls) {
    if (typeof raw !== 'string' || !raw) continue;
    const cleaned = raw.replace(/\\/g, '/').replace(/[?#].*$/, '');
    const m = cleaned.match(ALBUM_VOICE_ASSET_RE);
    if (m) set.add(m[1].toLowerCase());
  }
  return set;
}

async function fetchPreludeCommentsFromGateway(
  gatewayUrl: string,
  characterId: number,
  signal?: AbortSignal,
): Promise<unknown[]> {
  if (!ALBUM_PRELUDE_COMMENT_CHARACTER_IDS.has(characterId)) return [];
  const pad3 = String(characterId).padStart(3, '0');
  const relPath = `sounds/json/prelude_mypage_voices/${pad3}/mypage_comments.json`;
  try {
    const res = await gmRequest({
      method: 'GET',
      url: `${gatewayUrl}/assets/${relPath}?_=${Date.now()}`,
      headers: { 'Cache-Control': 'no-cache' },
      timeout: 10_000,
      signal,
    });
    if (res.status !== 200) return [];
    const parsed = JSON.parse(res.responseText.replace(/^\uFEFF/, '')) as unknown;
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

/**
 * Read-only album voice collector:
 *   - Calls `POST characterAlbums/characters/{id}` (never calls release/update endpoints).
 *   - Resolves paths via `resolveAlbumVoiceRelPath()` 3-branch rule.
 *   - Skips paths absent from `ASSET_MAP` (never guesses `?v=`) and skips tracks already in R2.
 *   - Fetches CDN `.m4a` without decryption (`fetch` decodes HTTP gzip), verifies `ftyp`, uploads raw `ArrayBuffer`.
 */
export async function syncAlbumVoicesToGateway(opts: {
  characterIds?: readonly number[];
  lockedOnly?: boolean;
  homeOnly?: boolean;
  skipAudio?: boolean;
  assetMap: AssetMapLike | null;
  requireFn: WebpackRequire | null;
  apiClient: ApiClientLike | null;
  cfg?: AssetGatewayConfig;
  signal?: AbortSignal;
  onLog?: (level: CollectLogLevel, text: string) => void;
  onProgress?: (msg: string, done?: number, total?: number) => void;
  onSummaryChange?: (summary: AlbumVoiceSyncSummary) => void;
}): Promise<AlbumVoiceSyncSummary> {
  const cfg = opts.cfg ?? readAssetGatewayConfig();
  const skipAudio = Boolean(opts.skipAudio);
  if (!skipAudio && !cfg.token) throw new Error('请先配置自有资源网关 ADMIN_TOKEN');
  if (!opts.apiClient || typeof opts.apiClient.post !== 'function') {
    throw new Error('游戏 API_CLIENT.post 尚未就绪，请进入游戏主页后再试');
  }

  const targetIds =
    opts.characterIds && opts.characterIds.length > 0
      ? Array.from(new Set(opts.characterIds.filter((id) => id >= 1 && id <= 28)))
      : [...ALBUM_CHARACTER_IDS];
  const lockedOnly = opts.lockedOnly !== false;
  const homeOnly = Boolean(opts.homeOnly);
  const knownVoicePaths = skipAudio ? null : buildKnownAlbumVoiceSet(opts.assetMap);
  const win = getPageWindow();

  const summary: AlbumVoiceSyncSummary = {
    checkedCharacters: 0,
    checkedTracks: 0,
    uploadedTracks: 0,
    r2HitTracks: 0,
    fallbackArchivedTracks: 0,
    skippedTracks: 0,
    missingInAssetMap: 0,
    failedTracks: 0,
    failedCharacters: 0,
    items: [],
  };

  const modeParts = [
    lockedOnly ? '仅未解锁' : '全部非空音频',
    homeOnly ? '仅主页类(home)' : '全部类型',
    skipAudio ? '仅导清单' : '核验并补采音频',
  ];
  opts.onLog?.(
    'info',
    `开始只读采集角色专辑语音（${targetIds.length} 名角色｜${modeParts.join('｜')}）...`,
  );

  let consecutiveApiFailures = 0;

  for (const characterId of targetIds) {
    if (opts.signal?.aborted) break;
    summary.checkedCharacters += 1;
    const pad3 = String(characterId).padStart(3, '0');
    opts.onProgress?.(
      `读取角色 #${pad3} 专辑 (${summary.checkedCharacters}/${targetIds.length})...`,
      summary.checkedCharacters - 1,
      Math.max(1, targetIds.length),
    );

    let albumResp: unknown = null;
    try {
      albumResp = await callWithTimeout(
        opts.apiClient.post(`characterAlbums/characters/${characterId}`, {}),
        12_000,
      );
    } catch (err) {
      opts.onLog?.(
        'warn',
        `角色 #${pad3} characterAlbums 读取异常：${err instanceof Error ? err.message : String(err)}`,
      );
    }

    const preludeComments = ALBUM_PRELUDE_COMMENT_CHARACTER_IDS.has(characterId)
      ? await fetchPreludeCommentsFromGateway(cfg.url, characterId, opts.signal)
      : [];
    const plan = buildAlbumVoicePlan(albumResp, characterId, preludeComments, {
      lockedOnly,
      homeOnly,
    });
    if (!plan) {
      summary.failedCharacters += 1;
      consecutiveApiFailures += 1;
      opts.onLog?.('warn', `角色 #${pad3} 专辑响应无效或超时，已跳过。`);
      opts.onSummaryChange?.({ ...summary });
      if (consecutiveApiFailures >= 3) {
        opts.onLog?.('warn', '连续 3 名角色读取失败，已提前中止以避免异常请求。');
        break;
      }
      await sleepMs(300);
      continue;
    }

    consecutiveApiFailures = 0;
    summary.items.push(...plan.planned);
    opts.onLog?.(
      'info',
      `[${summary.checkedCharacters}/${targetIds.length}] 角色 #${pad3}：总条目 ${plan.totalVoices}｜音频 ${plan.audioCount}｜未解锁 ${plan.lockedCount}｜主页类 ${plan.homeCount}(未解锁 ${plan.homeLockedCount})｜信赖度评论 ${plan.trustCommentsCount}｜命中 ${plan.planned.length}`,
    );

    if (skipAudio) {
      opts.onProgress?.(
        `已扫描角色 #${pad3} (${summary.checkedCharacters}/${targetIds.length})`,
        summary.checkedCharacters,
        Math.max(1, targetIds.length),
      );
      opts.onSummaryChange?.({ ...summary });
      await sleepMs(120);
      continue;
    }

    for (let i = 0; i < plan.planned.length; i += 1) {
      if (opts.signal?.aborted) break;
      const item = plan.planned[i];
      summary.checkedTracks += 1;

      const charBase = (summary.checkedCharacters - 1) / Math.max(1, targetIds.length);
      const charSpan = 1 / Math.max(1, targetIds.length);
      const frac = charBase + charSpan * ((i + 1) / Math.max(1, plan.planned.length));
      opts.onProgress?.(
        `#${pad3} 语音 ${i + 1}/${plan.planned.length}`,
        Math.round(frac * 100),
        100,
      );

      if (knownVoicePaths && !knownVoicePaths.has(item.relPath.toLowerCase())) {
        summary.missingInAssetMap += 1;
        opts.onLog?.('skip', `ASSET_MAP 无此路径，跳过（不猜版本）：${item.relPath}`);
        opts.onSummaryChange?.({ ...summary });
        continue;
      }

      const r2State = await checkGatewayR2Asset(cfg.url, item.relPath, opts.signal);
      if (r2State === 'r2-hit') {
        summary.r2HitTracks += 1;
        summary.skippedTracks += 1;
        opts.onSummaryChange?.({ ...summary });
        continue;
      }
      if (r2State === 'fallback-archived') {
        summary.fallbackArchivedTracks += 1;
        summary.skippedTracks += 1;
        opts.onLog?.('ok', `网关回源补档 ${item.relPath}`);
        opts.onSummaryChange?.({ ...summary });
        continue;
      }

      const officialUrl = buildOfficialAssetUrl(opts.assetMap, opts.requireFn, item.relPath, '');
      if (!officialUrl) {
        summary.failedTracks += 1;
        opts.onLog?.('warn', `专辑语音 ${item.relPath} 加密地址未就绪`);
        opts.onSummaryChange?.({ ...summary });
        continue;
      }

      try {
        const resp = await fetchWithRetryAfter(win, officialUrl, 30_000, opts.signal, opts.onLog);
        if (!resp.ok) {
          summary.failedTracks += 1;
          opts.onLog?.('err', `专辑语音 ${item.relPath} 官服 HTTP ${resp.status}`);
          opts.onSummaryChange?.({ ...summary });
          continue;
        }
        const ct = (resp.headers.get('Content-Type') || '').toLowerCase();
        if (ct.includes('text/html')) {
          summary.failedTracks += 1;
          opts.onLog?.('err', `专辑语音 ${item.relPath} 官服返回 HTML`);
          opts.onSummaryChange?.({ ...summary });
          continue;
        }
        const buf = await resp.arrayBuffer();
        if (!isLikelyMp4AudioBuffer(buf)) {
          summary.failedTracks += 1;
          opts.onLog?.('err', `专辑语音 ${item.relPath} 非有效 AAC/ftyp 音频 (${buf.byteLength} B)`);
          opts.onSummaryChange?.({ ...summary });
          continue;
        }
        await uploadBinaryToGateway(cfg, item.relPath, buf, 'audio/mp4', opts.signal, 60_000);
        summary.uploadedTracks += 1;
        opts.onLog?.(
          'ok',
          `已上传专辑语音 ${item.relPath} (${(buf.byteLength / 1024).toFixed(1)} KB)`,
        );
        opts.onSummaryChange?.({ ...summary });
        await sleepMs(80);
      } catch (err) {
        summary.failedTracks += 1;
        opts.onLog?.(
          'err',
          `专辑语音 ${item.relPath} 异常：${err instanceof Error ? err.message : String(err)}`,
        );
        opts.onSummaryChange?.({ ...summary });
      }
    }

    if (!opts.signal?.aborted) await sleepMs(250);
  }

  return summary;
}
