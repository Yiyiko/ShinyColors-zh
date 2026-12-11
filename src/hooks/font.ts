import type { HookContext, HookInstallResult } from './types';

const FONT_STYLE_ID = 'sczh-font-style';
const FONT_PRELOAD_PREFIX = 'sczh-font-preload-';
export const SCZH_FONTS_READY_EVENT = 'sczh:fonts-ready';

const GAME_FONT_CSS_RE = /primula-(?:UDKakugo|Humming)/i;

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

function pushFace(rules: string[], family: string, weight: number, primaryUrl: string): void {
  rules.push(`
@font-face {
  font-family: "${family}";
  font-weight: ${weight};
  font-display: swap;
  src: url("${primaryUrl}") format("woff2");
}`);
}

export async function installFontHook(ctx: HookContext): Promise<HookInstallResult> {
  if (typeof document === 'undefined') {
    ctx.diag.setHook('font', 'notFound', 'DOM unavailable');
    return { name: 'font', status: 'notFound', detail: 'DOM unavailable' };
  }

  try {
    const { manifest } = await ctx.repo.getManifest();
    const heitiUrl = ctx.repo.buildAssetUrl('data/font/heiti.woff2', manifest);
    const yuantiUrl = ctx.repo.buildAssetUrl('data/font/yuanti.woff2', manifest);

    if (!heitiUrl && !yuantiUrl) {
      ctx.diag.setHook('font', 'notFound', 'font assets missing in manifest');
      return { name: 'font', status: 'notFound', detail: 'font assets missing in manifest' };
    }

    const rules: string[] = [];
    const regularUrl = heitiUrl ?? yuantiUrl!;
    const boldUrl = yuantiUrl ?? heitiUrl!;

    if (heitiUrl) upsertFontPreload(`${FONT_PRELOAD_PREFIX}heiti`, heitiUrl);
    if (yuantiUrl) upsertFontPreload(`${FONT_PRELOAD_PREFIX}yuanti`, yuantiUrl);

    // Override ALL 4 game font-family names (including PR #17238 alias "UDKakugoSmallPr6-B" without underscore)
    // so Bandai Namco's Japanese primula-* subsets can never mix thick JP kanji with thin CN glyphs.
    for (const family of ['UDKakugo_SmallPr6-B', 'UDKakugoSmallPr6-B']) {
      pushFace(rules, family, 400, regularUrl);
      pushFace(rules, family, 700, boldUrl);
    }
    for (const family of ['HummingStd-E', 'UDKakugo_SmallPr6-E']) {
      pushFace(rules, family, 400, boldUrl);
      pushFace(rules, family, 700, boldUrl);
    }

    const head = document.head ?? document.documentElement;
    neutralizeGameFontStyles(head);

    const existing = document.getElementById(FONT_STYLE_ID);
    existing?.remove();

    const style = document.createElement('style');
    style.id = FONT_STYLE_ID;
    style.textContent = rules.join('\n');
    head.appendChild(style);

    // Watch <head> briefly in case webpack style-loader injects game font.css after our hook installs
    if (typeof MutationObserver === 'function' && head) {
      const obs = new MutationObserver(() => {
        const stripped = neutralizeGameFontStyles(head);
        if (stripped > 0 && style.parentNode === head && head.lastChild !== style) {
          head.appendChild(style);
        }
      });
      obs.observe(head, { childList: true });
      if (typeof setTimeout === 'function') {
        setTimeout(() => obs.disconnect(), 20_000);
      }
    }

    // Pre-warm all overridden faces and notify text hook to re-rasterize any early-mounted canvas labels
    const fontsApi = (document as Document & { fonts?: { load?: (font: string) => Promise<unknown> } }).fonts;
    if (fontsApi && typeof fontsApi.load === 'function') {
      const loads: Promise<unknown>[] = [
        fontsApi.load('400 16px "UDKakugo_SmallPr6-B"'),
        fontsApi.load('700 16px "UDKakugo_SmallPr6-B"'),
        fontsApi.load('400 16px "UDKakugoSmallPr6-B"'),
        fontsApi.load('400 16px "HummingStd-E"'),
      ];
      void Promise.allSettled(loads).then(() => {
        if (typeof window !== 'undefined') {
          (window as unknown as Record<string, unknown>).__SCZH_FONTS_READY__ = true;
          if (typeof CustomEvent === 'function') {
            window.dispatchEvent(new CustomEvent(SCZH_FONTS_READY_EVENT));
          }
        }
      });
    }

    const detail = [heitiUrl ? 'heiti' : '', yuantiUrl ? 'yuanti' : ''].filter(Boolean).join('+');
    ctx.diag.setHook('font', 'ok', detail);
    return { name: 'font', status: 'ok', detail };
  } catch (err) {
    ctx.diag.recordError('font', err);
    ctx.diag.setHook('font', 'failed', err instanceof Error ? err.message : String(err));
    return { name: 'font', status: 'failed', detail: String(err) };
  }
}
