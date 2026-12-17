import type { HookContext, HookInstallResult } from './types';

const FONT_STYLE_ID = 'sczh-font-style';
const FONT_PRELOAD_PREFIX = 'sczh-font-preload-';
export const SCZH_FONTS_READY_EVENT = 'sczh:fonts-ready';

const GAME_FONT_CSS_RE = /primula-(?:UDKakugo|Humming)/i;
const FONT_VERIFY_SAMPLE = '灯织快带他去派出所吧樱木真乃';
const FONT_RETRY_DELAYS_MS = [3_000, 8_000, 15_000] as const;

interface FontsApiLike {
  load?: (font: string, text?: string) => Promise<unknown>;
  check?: (font: string, text?: string) => boolean;
}

function resolveAssetUrls(ctx: HookContext, relPath: string, manifest: Parameters<HookContext['repo']['buildAssetUrl']>[1]): string[] {
  const repoAny = ctx.repo as HookContext['repo'] & {
    buildAssetUrls?: (p: string, m: typeof manifest) => string[];
  };
  if (typeof repoAny.buildAssetUrls === 'function') {
    const list = repoAny.buildAssetUrls(relPath, manifest);
    if (list.length > 0) return list;
  }
  const single = ctx.repo.buildAssetUrl(relPath, manifest);
  return single ? [single] : [];
}

function upsertFontPreload(id: string, href: string): void {
  const existing = document.getElementById(id);
  existing?.remove();
  const link = document.createElement('link');
  link.id = id;
  link.rel = 'preload';
  link.as = 'font';
  link.type = 'font/woff2';
  link.crossOrigin = 'anonymous';
  link.href = href;
  (document.head ?? document.documentElement).appendChild(link);
}

function neutralizeGameFontStyles(head: Element): number {
  let removed = 0;
  const styles = head.querySelectorAll?.('style');
  if (!styles) return 0;
  for (const el of Array.from(styles)) {
    if (el.id === FONT_STYLE_ID) continue;
    const css = el.textContent ?? '';
    if (GAME_FONT_CSS_RE.test(css)) {
      el.remove();
      removed += 1;
    }
  }
  return removed;
}

function pushFace(rules: string[], family: string, weight: number, urls: readonly string[]): void {
  const srcList = urls.map((u) => `url("${u}") format("woff2")`).join(',\n    ');
  rules.push(`
@font-face {
  font-family: "${family}";
  font-weight: ${weight};
  font-display: swap;
  src: ${srcList};
}`);
}

function dispatchFontsReady(): void {
  if (typeof window === 'undefined') return;
  (window as unknown as Record<string, unknown>).__SCZH_FONTS_READY__ = true;
  if (typeof CustomEvent === 'function') {
    window.dispatchEvent(new CustomEvent(SCZH_FONTS_READY_EVENT));
  }
}

function scheduleFontWarmup(fontsApi: FontsApiLike, attempt = 0): void {
  const queries = [
    '400 16px "UDKakugo_SmallPr6-B"',
    '700 16px "UDKakugo_SmallPr6-B"',
    '400 16px "UDKakugoSmallPr6-B"',
    '400 16px "HummingStd-E"',
    '400 16px "UDKakugo_SmallPr6-E"',
  ];
  const loads = queries.map((q) => fontsApi.load!(q, FONT_VERIFY_SAMPLE));

  void Promise.allSettled(loads).then((results) => {
    let anyFulfilled = false;
    let loadedFaceCount = 0;
    for (const r of results) {
      if (r.status === 'fulfilled') {
        anyFulfilled = true;
        if (Array.isArray(r.value)) {
          loadedFaceCount += r.value.length;
        }
      }
    }

    const browserCheckFailed =
      typeof fontsApi.check === 'function' &&
      loadedFaceCount === 0 &&
      !fontsApi.check('400 16px "UDKakugo_SmallPr6-B"', FONT_VERIFY_SAMPLE);

    if (anyFulfilled && !browserCheckFailed) {
      dispatchFontsReady();
      return;
    }

    const nextDelay = FONT_RETRY_DELAYS_MS[attempt];
    if (typeof nextDelay === 'number' && typeof setTimeout === 'function') {
      setTimeout(() => scheduleFontWarmup(fontsApi, attempt + 1), nextDelay);
    } else if (anyFulfilled) {
      dispatchFontsReady();
    }
  });
}

export async function installFontHook(ctx: HookContext): Promise<HookInstallResult> {
  if (typeof document === 'undefined') {
    ctx.diag.setHook('font', 'notFound', 'DOM unavailable');
    return { name: 'font', status: 'notFound', detail: 'DOM unavailable' };
  }

  try {
    const { manifest } = await ctx.repo.getManifest();
    const heitiUrls = resolveAssetUrls(ctx, 'data/font/heiti.woff2', manifest);
    const yuantiUrls = resolveAssetUrls(ctx, 'data/font/yuanti.woff2', manifest);

    if (heitiUrls.length === 0 && yuantiUrls.length === 0) {
      ctx.diag.setHook('font', 'notFound', 'font assets missing in manifest');
      return { name: 'font', status: 'notFound', detail: 'font assets missing in manifest' };
    }

    const rules: string[] = [];
    const regularUrls = heitiUrls.length > 0 ? heitiUrls : yuantiUrls;
    const boldUrls = yuantiUrls.length > 0 ? yuantiUrls : heitiUrls;

    if (heitiUrls[0]) upsertFontPreload(`${FONT_PRELOAD_PREFIX}heiti`, heitiUrls[0]);
    if (yuantiUrls[0]) upsertFontPreload(`${FONT_PRELOAD_PREFIX}yuanti`, yuantiUrls[0]);

    // Override ALL 4 game font-family names (including PR #17238 alias "UDKakugoSmallPr6-B" without underscore)
    // with multi-mirror fallback URLs so transient GitHub Pages glitches never drop back to system fonts.
    for (const family of ['UDKakugo_SmallPr6-B', 'UDKakugoSmallPr6-B']) {
      pushFace(rules, family, 400, regularUrls);
      pushFace(rules, family, 700, boldUrls);
    }
    for (const family of ['HummingStd-E', 'UDKakugo_SmallPr6-E']) {
      pushFace(rules, family, 400, boldUrls);
      pushFace(rules, family, 700, boldUrls);
    }

    const head = document.head ?? document.documentElement;
    neutralizeGameFontStyles(head);

    const existing = document.getElementById(FONT_STYLE_ID);
    existing?.remove();

    const style = document.createElement('style');
    style.id = FONT_STYLE_ID;
    style.textContent = rules.join('\n');
    head.appendChild(style);

    // Keep persistent lightweight <head> guard so late-mounted game font.css chunks can never override our faces
    if (typeof MutationObserver === 'function' && head) {
      const obs = new MutationObserver(() => {
        const stripped = neutralizeGameFontStyles(head);
        if (stripped > 0 && style.parentNode === head && head.lastChild !== style) {
          head.appendChild(style);
        }
      });
      obs.observe(head, { childList: true });
    }

    // Pre-warm all overridden faces with real Chinese sample text, retrying automatically on transient failure
    const fontsApi = (document as Document & { fonts?: FontsApiLike }).fonts;
    if (fontsApi && typeof fontsApi.load === 'function') {
      scheduleFontWarmup(fontsApi, 0);
    }

    const detail = [heitiUrls.length > 0 ? 'heiti' : '', yuantiUrls.length > 0 ? 'yuanti' : '']
      .filter(Boolean)
      .join('+');
    ctx.diag.setHook('font', 'ok', detail);
    return { name: 'font', status: 'ok', detail };
  } catch (err) {
    ctx.diag.recordError('font', err);
    ctx.diag.setHook('font', 'failed', err instanceof Error ? err.message : String(err));
    return { name: 'font', status: 'failed', detail: String(err) };
  }
}
