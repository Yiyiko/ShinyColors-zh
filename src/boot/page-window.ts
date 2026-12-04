/**
 * Returns the real page `window` object when running inside a userscript sandbox
 * (e.g. Tampermonkey on Edge/Chrome MV3 where `@inject-into page` is ignored and `@grant` isolates `window`),
 * while transparently returning `window` on Violentmonkey (`@inject-into page`) and test environments.
 */
export function getPageWindow(): Window & typeof globalThis {
  try {
    if (typeof unsafeWindow !== 'undefined' && unsafeWindow) {
      return unsafeWindow;
    }
  } catch {
    // Ignore ReferenceError in strict non-userscript environments
  }
  if (typeof window !== 'undefined') {
    return window as Window & typeof globalThis;
  }
  return globalThis as unknown as Window & typeof globalThis;
}
