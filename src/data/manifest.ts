import type { ModuleName } from '../locator';
import type { DataCache } from './cache-idb';
import { fetchWithFallback, type TextFetcher } from './sources';

export interface ManifestData {
  version: string;
  generatedAt: string;
  upstreamCommit: string;
  files: Record<string, string>;
  moduleHints?: Partial<Record<ModuleName, number[]>>;
}

export type StoryIndexTuple = [logicalPath: string, hash: string, isAI?: boolean];

export interface LoadedManifest {
  manifest: ManifestData;
  source: string;
  fromCache: boolean;
}

const MANIFEST_CACHE_KEY = 'manifest.json';

export async function loadManifest(options: {
  cache: DataCache;
  sources?: readonly string[];
  fetcher?: TextFetcher;
  timeoutMs?: number;
  race?: boolean;
  revalidateIntervalMs?: number;
  onBackgroundUpdate?: (loaded: LoadedManifest) => void;
}): Promise<LoadedManifest> {
  const fetchRemote = async (): Promise<LoadedManifest> => {
    const res = await fetchWithFallback('manifest.json', {
      sources: options.sources,
      queryHash: String(Math.floor(Date.now() / 60_000)),
      timeoutMs: options.timeoutMs,
      fetcher: options.fetcher,
      race: options.race,
    });
    const manifest = JSON.parse(res.text) as ManifestData;
    await options.cache.set(MANIFEST_CACHE_KEY, manifest.version, manifest);
    return { manifest, source: res.source, fromCache: false };
  };

  // Stale-While-Revalidate: return cached manifest in ~0ms for instant startup,
  // while refreshing in the background for next reload & fastest CDN discovery.
  const cached = await options.cache.get<ManifestData>(MANIFEST_CACHE_KEY).catch(() => null);
  if (cached?.value) {
    const interval = options.revalidateIntervalMs ?? 0;
    const age = Date.now() - cached.updatedAt;
    const isFresh = interval > 0 && age >= 0 && age < interval;
    if (!isFresh) {
      void fetchRemote()
        .then((fresh) => {
          options.onBackgroundUpdate?.(fresh);
        })
        .catch(() => undefined);
    }
    return { manifest: cached.value, source: 'IndexedDB (SWR cache)', fromCache: true };
  }

  return fetchRemote();
}

export async function loadCachedTextFile(
  relPath: string,
  expectedHash: string,
  options: {
    cache: DataCache;
    sources?: readonly string[];
    fetcher?: TextFetcher;
    timeoutMs?: number;
    hedgeDelayMs?: number;
  },
): Promise<{ text: string; fromCache: boolean; source: string }> {
  const cached = await options.cache.get<string>(relPath).catch(() => null);
  if (cached && cached.hash === expectedHash) {
    return { text: cached.value, fromCache: true, source: 'cache' };
  }

  try {
    const res = await fetchWithFallback(relPath, {
      sources: options.sources,
      queryHash: expectedHash,
      timeoutMs: options.timeoutMs,
      fetcher: options.fetcher,
      hedgeDelayMs: options.hedgeDelayMs,
    });
    await options.cache.set(relPath, expectedHash, res.text);
    return { text: res.text, fromCache: false, source: res.source };
  } catch (err) {
    if (cached && typeof cached.value === 'string' && cached.value.length > 0) {
      return { text: cached.value, fromCache: true, source: 'cache (stale fallback)' };
    }
    throw err;
  }
}
