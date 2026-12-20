import { describe, expect, it, vi } from 'vitest';
import {
  fetchWithFallback,
  loadCachedTextFile,
  loadManifest,
  MemoryCache,
  type DataCache,
  type ManifestData,
} from '../src/data';

function makeManifest(version: string): ManifestData {
  return {
    version,
    generatedAt: '2026-12-03T00:00:00Z',
    upstreamCommit: 'abcdef12',
    files: { 'data/common.csv': `hash_${version}` },
  };
}

describe('Data layer SWR caching and multi-CDN racing', () => {
  it('returns cached manifest immediately via SWR and updates cache in background', async () => {
    const cache = new MemoryCache();
    await cache.set('manifest.json', '0.3.10', makeManifest('0.3.10'));

    const onBackgroundUpdate = vi.fn();
    let resolveRemote!: (txt: string) => void;
    const fetcher = vi.fn(
      () =>
        new Promise<string>((resolve) => {
          resolveRemote = resolve;
        }),
    );

    const loaded = await loadManifest({
      cache,
      sources: ['https://slow.example/'],
      fetcher,
      onBackgroundUpdate,
    });

    expect(loaded.fromCache).toBe(true);
    expect(loaded.manifest.version).toBe('0.3.10');
    expect(fetcher).toHaveBeenCalledTimes(1);

    // Complete background refresh
    resolveRemote(JSON.stringify(makeManifest('0.3.11')));
    await new Promise((r) => setTimeout(r, 20));

    expect(onBackgroundUpdate).toHaveBeenCalledTimes(1);
    const updated = await cache.get<ManifestData>('manifest.json');
    expect(updated?.value.version).toBe('0.3.11');
  });

  it('skips background manifest revalidation when cache is within revalidateIntervalMs', async () => {
    let cachedUpdatedAt = Date.now();
    const staleManifest = makeManifest('0.3.37');
    const setSpy = vi.fn(async () => undefined);
    const cache: DataCache = {
      async get<T = unknown>() {
        return {
          key: 'manifest.json',
          hash: '0.3.37',
          value: staleManifest as unknown as T,
          updatedAt: cachedUpdatedAt,
        };
      },
      set: setSpy,
      delete: vi.fn(async () => undefined),
      clear: vi.fn(async () => undefined),
    };
    const fetcher = vi.fn(async () => JSON.stringify(makeManifest('0.3.38')));

    const freshLoaded = await loadManifest({
      cache,
      sources: ['https://fast.example/'],
      fetcher,
      revalidateIntervalMs: 60_000,
    });
    expect(freshLoaded.fromCache).toBe(true);
    expect(fetcher).not.toHaveBeenCalled();

    cachedUpdatedAt = Date.now() - 61_000;
    const staleLoaded = await loadManifest({
      cache,
      sources: ['https://fast.example/'],
      fetcher,
      revalidateIntervalMs: 60_000,
    });
    expect(staleLoaded.fromCache).toBe(true);
    expect(fetcher).toHaveBeenCalledTimes(1);
    await new Promise((r) => setTimeout(r, 20));
    expect(setSpy).toHaveBeenCalledTimes(1);
  });

  it('races mirrors concurrently when race=true and resolves with the fastest source', async () => {
    const fetcher = vi.fn(async (url: string) => {
      if (url.startsWith('https://slow.example/')) {
        await new Promise((r) => setTimeout(r, 120));
        return 'from-slow';
      }
      await new Promise((r) => setTimeout(r, 10));
      return 'from-fast';
    });

    const start = Date.now();
    const res = await fetchWithFallback('manifest.json', {
      sources: ['https://slow.example/', 'https://fast.example/'],
      fetcher,
      race: true,
    });

    expect(res.source).toBe('https://fast.example/');
    expect(res.text).toBe('from-fast');
    expect(Date.now() - start).toBeLessThan(90);
  });

  it('falls back to stale cached text file when network fails', async () => {
    const cache = new MemoryCache();
    await cache.set('data/common.csv', 'old_hash', 'text,trans\nホーム,主页\n');

    const res = await loadCachedTextFile('data/common.csv', 'new_hash', {
      cache,
      sources: ['https://offline.example/'],
      fetcher: async () => {
        throw new Error('network down');
      },
    });

    expect(res.fromCache).toBe(true);
    expect(res.source).toContain('stale');
    expect(res.text).toContain('主页');
  });
});
