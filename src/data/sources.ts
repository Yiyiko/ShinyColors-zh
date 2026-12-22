import { DATA_SOURCES } from '../meta';

export interface FetchTextResult {
  source: string;
  url: string;
  text: string;
}

export type TextFetcher = (url: string, timeoutMs: number) => Promise<string>;

function joinUrl(base: string, relPath: string): string {
  const b = base.endsWith('/') ? base : `${base}/`;
  const p = relPath.replace(/^\/+/, '');
  return `${b}${p}`;
}

export async function defaultTextFetcher(url: string, timeoutMs: number): Promise<string> {
  if (typeof GM_xmlhttpRequest === 'function') {
    return new Promise<string>((resolve, reject) => {
      GM_xmlhttpRequest({
        method: 'GET',
        url,
        timeout: timeoutMs,
        onload: (res) => {
          if (res.status >= 200 && res.status < 300) {
            resolve(res.responseText);
          } else {
            reject(new Error(`HTTP ${res.status} for ${url}`));
          }
        },
        onerror: () => reject(new Error(`Network error for ${url}`)),
        ontimeout: () => reject(new Error(`Timeout (${timeoutMs}ms) for ${url}`)),
      });
    });
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, { signal: controller.signal });
    if (!res.ok) throw new Error(`HTTP ${res.status} for ${url}`);
    return await res.text();
  } finally {
    clearTimeout(timer);
  }
}

export function buildSourceList(customSource?: string | null): string[] {
  const list: string[] = [];
  if (customSource && /^https?:\/\//i.test(customSource.trim())) {
    list.push(customSource.trim());
  }
  for (const src of DATA_SOURCES) {
    if (!list.includes(src)) list.push(src);
  }
  return list;
}

export const PREFERRED_SOURCE_STORAGE_KEY = 'sczh:preferredSource:v1';
const PREFERRED_SOURCE_TTL_MS = 6 * 60 * 60 * 1000;

export function readPreferredSource(allowedSources: readonly string[]): string | null {
  try {
    if (typeof localStorage === 'undefined') return null;
    const raw = localStorage.getItem(PREFERRED_SOURCE_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as { url?: string; savedAt?: number };
    if (
      typeof parsed.url === 'string' &&
      typeof parsed.savedAt === 'number' &&
      Date.now() - parsed.savedAt <= PREFERRED_SOURCE_TTL_MS &&
      allowedSources.includes(parsed.url)
    ) {
      return parsed.url;
    }
  } catch {
    // Ignore storage errors
  }
  return null;
}

export function writePreferredSource(url: string | null): void {
  try {
    if (typeof localStorage === 'undefined') return;
    if (!url) {
      localStorage.removeItem(PREFERRED_SOURCE_STORAGE_KEY);
    } else {
      localStorage.setItem(
        PREFERRED_SOURCE_STORAGE_KEY,
        JSON.stringify({ url, savedAt: Date.now() }),
      );
    }
  } catch {
    // Ignore storage errors
  }
}

function firstFulfilled<T>(promises: readonly Promise<T>[]): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    if (promises.length === 0) {
      reject(new Error('No data sources configured'));
      return;
    }
    const errors: string[] = new Array(promises.length);
    let settled = false;
    let remaining = promises.length;

    promises.forEach((p, idx) => {
      p.then(
        (val) => {
          if (!settled) {
            settled = true;
            resolve(val);
          }
        },
        (err) => {
          errors[idx] = err instanceof Error ? err.message : String(err);
          remaining -= 1;
          if (remaining === 0 && !settled) {
            reject(new Error(errors.join('; ')));
          }
        },
      );
    });
  });
}

function hedgedFetch(
  relPath: string,
  sources: readonly string[],
  suffix: string,
  timeoutMs: number,
  hedgeDelayMs: number,
  fetcher: TextFetcher,
): Promise<FetchTextResult> {
  return new Promise<FetchTextResult>((resolve, reject) => {
    const errors: string[] = new Array(sources.length);
    let settled = false;
    let remaining = sources.length;
    let nextIdx = 0;
    let hedgeTimer: ReturnType<typeof setTimeout> | null = null;

    const clearTimer = (): void => {
      if (hedgeTimer !== null) {
        clearTimeout(hedgeTimer);
        hedgeTimer = null;
      }
    };

    const scheduleNext = (): void => {
      clearTimer();
      if (settled || nextIdx >= sources.length) return;
      hedgeTimer = setTimeout(() => {
        hedgeTimer = null;
        launchNext();
      }, hedgeDelayMs);
    };

    const launchNext = (): void => {
      if (settled || nextIdx >= sources.length) return;
      const idx = nextIdx++;
      const source = sources[idx];
      const url = joinUrl(source, relPath) + suffix;
      if (nextIdx < sources.length) {
        scheduleNext();
      }
      fetcher(url, timeoutMs).then(
        (text) => {
          if (!settled) {
            settled = true;
            clearTimer();
            resolve({ source, url, text });
          }
        },
        (err) => {
          errors[idx] = `${source}: ${err instanceof Error ? err.message : String(err)}`;
          remaining -= 1;
          if (settled) return;
          if (remaining === 0) {
            clearTimer();
            reject(new Error(`All data sources failed for "${relPath}": ${errors.join('; ')}`));
            return;
          }
          // Current source failed early: immediately kick off the next unlaunched mirror
          if (nextIdx < sources.length) {
            clearTimer();
            launchNext();
          }
        },
      );
    };

    launchNext();
  });
}

export async function fetchWithFallback(
  relPath: string,
  options: {
    sources?: readonly string[];
    queryHash?: string;
    timeoutMs?: number;
    fetcher?: TextFetcher;
    race?: boolean;
    hedgeDelayMs?: number;
  } = {},
): Promise<FetchTextResult> {
  const sources = options.sources ?? DATA_SOURCES;
  const timeoutMs = options.timeoutMs ?? 10_000;
  const fetcher = options.fetcher ?? defaultTextFetcher;
  const suffix = options.queryHash ? `?v=${encodeURIComponent(options.queryHash)}` : '';

  if (options.race && sources.length > 1) {
    try {
      return await firstFulfilled(
        sources.map(async (source) => {
          const url = joinUrl(source, relPath) + suffix;
          try {
            const text = await fetcher(url, timeoutMs);
            return { source, url, text };
          } catch (err) {
            throw new Error(`${source}: ${err instanceof Error ? err.message : String(err)}`);
          }
        }),
      );
    } catch (err) {
      throw new Error(
        `All data sources failed for "${relPath}": ${err instanceof Error ? err.message : String(err)}`,
      );
    }
  }

  if (options.hedgeDelayMs && options.hedgeDelayMs > 0 && sources.length > 1) {
    return hedgedFetch(relPath, sources, suffix, timeoutMs, options.hedgeDelayMs, fetcher);
  }

  const errors: string[] = [];
  for (const source of sources) {
    const url = joinUrl(source, relPath) + suffix;
    try {
      const text = await fetcher(url, timeoutMs);
      return { source, url, text };
    } catch (err) {
      errors.push(`${source}: ${err instanceof Error ? err.message : String(err)}`);
    }
  }

  throw new Error(`All data sources failed for "${relPath}": ${errors.join('; ')}`);
}
