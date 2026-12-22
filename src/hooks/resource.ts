import type { ManifestData } from '../data/manifest';
import type { ImageRule } from '../data/repository';
import type { HookContext, HookInstallResult } from './types';

interface ResourceInstance {
  name?: string;
  url?: string;
  crossOrigin?: string | boolean;
  isComplete?: boolean;
  error?: unknown;
  _loadElement?: (this: ResourceInstance, type: string) => unknown;
  __sczhWrapped?: boolean;
}

interface ResourceProto {
  _loadElement?: (this: ResourceInstance, type: string) => unknown;
}

interface LoaderProto {
  _loadResource?: (resource: ResourceInstance, dequeue: unknown) => unknown;
}

interface EzgLoaderLike {
  loaders?: {
    Resource?: { prototype?: ResourceProto };
    Loader?: { prototype?: LoaderProto };
  };
}

interface WebpModuleLike {
  isSupportedWebP?: () => boolean;
  toWebPUrl?: (path: string) => string;
}

export interface ResourceHookOptions {
  hedgeDelayMs?: number;
  totalTimeoutMs?: number;
}

const DEFAULT_IMAGE_HEDGE_DELAY_MS = 2_500;
const DEFAULT_IMAGE_TOTAL_TIMEOUT_MS = 6_500;

function resolveCandidateAssetUrls(
  repo: HookContext['repo'],
  relPath: string,
  manifest: ManifestData,
): string[] {
  const repoAny = repo as HookContext['repo'] & {
    buildAssetUrls?: (p: string, m: ManifestData) => string[];
  };
  if (typeof repoAny.buildAssetUrls === 'function') {
    const urls = repoAny.buildAssetUrls(relPath, manifest);
    if (urls.length > 0) return urls;
  }
  const single = repo.buildAssetUrl(relPath, manifest);
  return single ? [single] : [];
}

/**
 * Probes candidate mirror image URLs using staggered hedging (start mirror 1, hedge mirror 2
 * after `hedgeDelayMs` or immediately on error) and returns the first URL that loads cleanly,
 * or `null` when all mirrors fail / exceed `totalTimeoutMs` (caller falls back to official asset).
 */
export function probeImageWithHedge(
  urls: readonly string[],
  options: {
    hedgeDelayMs?: number;
    totalTimeoutMs?: number;
    onMirrorFail?: (url: string) => void;
  } = {},
): Promise<string | null> {
  if (urls.length === 0 || typeof Image !== 'function') {
    return Promise.resolve(urls[0] ?? null);
  }
  const hedgeDelayMs = options.hedgeDelayMs ?? DEFAULT_IMAGE_HEDGE_DELAY_MS;
  const totalTimeoutMs = options.totalTimeoutMs ?? DEFAULT_IMAGE_TOTAL_TIMEOUT_MS;

  return new Promise<string | null>((resolve) => {
    let settled = false;
    let remaining = urls.length;
    let nextIdx = 0;
    let hedgeTimer: ReturnType<typeof setTimeout> | null = null;
    let totalTimer: ReturnType<typeof setTimeout> | null = null;
    const activeImages: HTMLImageElement[] = [];
    const launchedUrls: string[] = [];

    const cleanup = (): void => {
      if (hedgeTimer !== null) {
        clearTimeout(hedgeTimer);
        hedgeTimer = null;
      }
      if (totalTimer !== null) {
        clearTimeout(totalTimer);
        totalTimer = null;
      }
      for (const img of activeImages) {
        img.onload = null;
        img.onerror = null;
      }
      activeImages.length = 0;
    };

    const finish = (winner: string | null): void => {
      if (settled) return;
      settled = true;
      cleanup();
      resolve(winner);
    };

    const scheduleNext = (): void => {
      if (hedgeTimer !== null) {
        clearTimeout(hedgeTimer);
        hedgeTimer = null;
      }
      if (settled || nextIdx >= urls.length) return;
      hedgeTimer = setTimeout(() => {
        hedgeTimer = null;
        launchNext();
      }, hedgeDelayMs);
    };

    const launchNext = (): void => {
      if (settled || nextIdx >= urls.length) return;
      const url = urls[nextIdx++];
      launchedUrls.push(url);
      if (nextIdx < urls.length) {
        scheduleNext();
      }
      try {
        const img = new Image();
        activeImages.push(img);
        img.crossOrigin = 'anonymous';
        img.onload = () => finish(url);
        img.onerror = () => {
          options.onMirrorFail?.(url);
          remaining -= 1;
          if (settled) return;
          if (remaining <= 0) {
            finish(null);
            return;
          }
          if (nextIdx < urls.length) {
            if (hedgeTimer !== null) {
              clearTimeout(hedgeTimer);
              hedgeTimer = null;
            }
            launchNext();
          }
        };
        img.src = url;
      } catch {
        remaining -= 1;
        if (remaining <= 0) finish(null);
        else launchNext();
      }
    };

    totalTimer = setTimeout(() => {
      totalTimer = null;
      if (!settled) {
        for (const u of launchedUrls) {
          options.onMirrorFail?.(u);
        }
        finish(null);
      }
    }, totalTimeoutMs);

    launchNext();
  });
}

export async function installResourceHook(
  ctx: HookContext,
  options: ResourceHookOptions = {},
): Promise<HookInstallResult> {
  const ezg = ctx.modules.AOBA?.value as EzgLoaderLike | null;
  const proto = ezg?.loaders?.Resource?.prototype;
  const loaderProto = ezg?.loaders?.Loader?.prototype;
  if (!proto || typeof proto._loadElement !== 'function') {
    ctx.diag.setHook('resource', 'notFound', 'Resource.prototype._loadElement unavailable');
    return {
      name: 'resource',
      status: 'notFound',
      detail: 'Resource.prototype._loadElement unavailable',
    };
  }

  let manifest: ManifestData | null = null;
  let imageMap = new Map<string, ImageRule>();
  let pictureMap = new Map<string, string>();
  const webp = ctx.modules.WEBP?.value as WebpModuleLike | null;
  const origLoadElement = proto._loadElement;

  const wrappedLoadElement = function (this: ResourceInstance, type: string) {
    try {
      if (
        type === 'image' &&
        manifest &&
        typeof this.name === 'string' &&
        typeof this.url === 'string'
      ) {
        let targetRelPath: string | null = null;
        const rule = imageMap.get(this.name);
        if (rule && this.url.endsWith(`v=${rule.version}`)) {
          let relPath = `data/image/${rule.url}`;
          if (webp?.isSupportedWebP?.() && !rule.url.startsWith('tips/') && webp.toWebPUrl) {
            const webpPath = webp.toWebPUrl(relPath);
            if (manifest.files[webpPath]) {
              relPath = webpPath;
            }
          }
          targetRelPath = relPath;
        } else if (rule) {
          ctx.diag.recordResourceMismatch({
            name: this.name,
            expectedVersion: rule.version,
            actualUrl: this.url,
          });
        } else if (this.name.startsWith('images/')) {
          const picRel = this.name.slice('images/'.length);
          if (pictureMap.has(picRel)) {
            targetRelPath = `data/picture/${picRel}`;
          }
        }

        if (targetRelPath) {
          const candidates = resolveCandidateAssetUrls(ctx.repo, targetRelPath, manifest);
          if (candidates.length > 0) {
            // In real browsers, pre-probe mirror candidates with hedged failover and
            // seamlessly fall back to the original official asset URL if all mirrors fail/timeout.
            if (typeof Image === 'function') {
              const origUrl = this.url;
              const origCrossOrigin = this.crossOrigin;
              const resourceName = this.name;
              void probeImageWithHedge(candidates, {
                hedgeDelayMs: options.hedgeDelayMs,
                totalTimeoutMs: options.totalTimeoutMs,
                onMirrorFail: (failedUrl) => ctx.repo.reportSourceFailure(failedUrl),
              }).then((winnerUrl) => {
                if (this.isComplete || this.error) return;
                if (winnerUrl) {
                  ctx.repo.reportSourceSuccess(winnerUrl);
                  this.url = winnerUrl;
                  this.crossOrigin = 'anonymous';
                  ctx.diag.recordResourceReplaced();
                } else {
                  this.url = origUrl;
                  this.crossOrigin = origCrossOrigin;
                  ctx.diag.recordError(
                    'resource',
                    new Error(`Mirror timeout/failure, fell back to official UI asset: ${resourceName}`),
                  );
                }
                origLoadElement.call(this, type);
              });
              return;
            }

            // Headless / Node test fallback (synchronous rewrite)
            this.url = candidates[0];
            this.crossOrigin = 'anonymous';
            ctx.diag.recordResourceReplaced();
          }
        }
      }
    } catch (err) {
      ctx.diag.recordError('resource', err);
    }
    return origLoadElement.call(this, type);
  };

  // Attach hook synchronously BEFORE awaiting dictionary fetches so early boot UI atlases are never missed
  let mode: string;
  try {
    const desc = Object.getOwnPropertyDescriptor(proto, '_loadElement');
    const canMutateProto =
      !Object.isFrozen(proto) && (!desc || desc.writable || desc.configurable);

    if (canMutateProto) {
      proto._loadElement = wrappedLoadElement;
      mode = 'proto';
    } else if (loaderProto && typeof loaderProto._loadResource === 'function') {
      // Resource.prototype is Object.freeze()'d by the game; wrap per-instance inside Loader._loadResource
      // without touching global Object.freeze.
      const origLoadResource = loaderProto._loadResource;
      loaderProto._loadResource = function (resource: ResourceInstance, dequeue: unknown) {
        if (resource && typeof resource === 'object' && !resource.__sczhWrapped) {
          try {
            Object.defineProperty(resource, '_loadElement', {
              configurable: true,
              writable: true,
              value: wrappedLoadElement,
            });
            resource.__sczhWrapped = true;
          } catch {
            // Ignore non-extensible resource instance
          }
        }
        return origLoadResource.call(this, resource, dequeue);
      };
      mode = 'loader-instance';
    } else {
      throw new Error('Resource.prototype is frozen and Loader.prototype._loadResource unavailable');
    }
  } catch (err) {
    ctx.diag.recordError('resource', err);
    ctx.diag.setHook('resource', 'failed', err instanceof Error ? err.message : String(err));
    return { name: 'resource', status: 'failed', detail: String(err) };
  }

  try {
    const [loadedManifest, loadedImages, loadedPictures] = await Promise.all([
      ctx.repo.getManifest(),
      ctx.repo.getImageMap(),
      ctx.repo.getPictureMap(),
    ]);
    manifest = loadedManifest.manifest;
    imageMap = loadedImages;
    pictureMap = loadedPictures;

    const detail = `mode=${mode}, images=${imageMap.size}, pictures=${pictureMap.size}`;
    ctx.diag.setHook('resource', 'ok', detail);
    return { name: 'resource', status: 'ok', detail };
  } catch (err) {
    ctx.diag.recordError('resource', err);
    ctx.diag.setHook('resource', 'failed', err instanceof Error ? err.message : String(err));
    return { name: 'resource', status: 'failed', detail: String(err) };
  }
}
