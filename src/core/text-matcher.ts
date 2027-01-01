import { normalizeLookupText } from './normalize';

export const STORY_TAG_MARKER = '\u200c';
const PURE_NUMERIC_OR_PUNCT_RE = /^[0-9０-９\s.,:/%+()\-~〜!！?？]+$/;
const ASCII_WORD_CHAR_RE = /[A-Za-z0-9]/;

function collapseInjectedNewlines(text: string): string {
  return text.replace(/[ \t\u3000]*\n+[ \t\u3000]*/g, (_match, offset: number, whole: string) => {
    const prev = offset > 0 ? whole[offset - 1] : '';
    const nextIdx = offset + _match.length;
    const next = nextIdx < whole.length ? whole[nextIdx] : '';
    return ASCII_WORD_CHAR_RE.test(prev) && ASCII_WORD_CHAR_RE.test(next) ? ' ' : '';
  });
}

export interface TextMatcherOptions {
  commonMap?: ReadonlyMap<string, string>;
  typeTextMap?: ReadonlyMap<string, string>;
  typingTtlMs?: number;
  now?: () => number;
}

/**
 * Matches PIXI static and typewriter texts while preventing partial typewriter frames
 * from being corrupted by static dictionary replacements.
 */
export class PixiTextMatcher {
  private commonMap: ReadonlyMap<string, string>;
  private typeTextMap: ReadonlyMap<string, string>;
  private commonNoWrapMap = new Map<string, string>();
  private typeTextNoWrapMap = new Map<string, string>();
  private staticCache = new Map<string, string | null>();
  private readonly typingTtlMs: number;
  private readonly now: () => number;
  private activeTyping: Array<{ text: string; expiresAt: number }> = [];

  constructor(options: TextMatcherOptions = {}) {
    this.commonMap = options.commonMap ?? new Map();
    this.typeTextMap = options.typeTextMap ?? new Map();
    this.typingTtlMs = options.typingTtlMs ?? 10_000;
    this.now = options.now ?? (() => Date.now());
    this.rebuildNoWrapIndexes();
  }

  setDictionaries(
    commonMap: ReadonlyMap<string, string>,
    typeTextMap: ReadonlyMap<string, string>,
  ): void {
    this.commonMap = commonMap;
    this.typeTextMap = typeTextMap;
    this.staticCache.clear();
    this.rebuildNoWrapIndexes();
  }

  private rebuildNoWrapIndexes(): void {
    this.commonNoWrapMap.clear();
    // Pass 1: prefer single-line dictionary entries so compact lookup never picks a wrapped button label over an inline term.
    for (const [k, v] of this.commonMap) {
      if (k.includes('\n')) continue;
      const compact = k.replace(/[\s\u3000]+/g, '');
      if (compact && !this.commonNoWrapMap.has(compact)) {
        this.commonNoWrapMap.set(compact, v);
      }
    }
    for (const [k, v] of this.commonMap) {
      if (!k.includes('\n')) continue;
      const compact = k.replace(/[\s\u3000]+/g, '');
      if (compact && !this.commonNoWrapMap.has(compact)) {
        this.commonNoWrapMap.set(compact, v);
      }
    }
    this.typeTextNoWrapMap.clear();
    for (const [k, v] of this.typeTextMap) {
      if (k.includes('\n')) continue;
      const compact = k.replace(/[\s\u3000]+/g, '');
      if (compact && !this.typeTextNoWrapMap.has(compact)) {
        this.typeTextNoWrapMap.set(compact, v);
      }
    }
    for (const [k, v] of this.typeTextMap) {
      if (!k.includes('\n')) continue;
      const compact = k.replace(/[\s\u3000]+/g, '');
      if (compact && !this.typeTextNoWrapMap.has(compact)) {
        this.typeTextNoWrapMap.set(compact, v);
      }
    }
  }

  private pruneExpired(): void {
    if (this.activeTyping.length === 0) return;
    const current = this.now();
    let hasExpired = false;
    for (let i = 0; i < this.activeTyping.length; i++) {
      if (this.activeTyping[i].expiresAt <= current) {
        hasExpired = true;
        break;
      }
    }
    if (hasExpired) {
      this.activeTyping = this.activeTyping.filter((item) => item.expiresAt > current);
    }
  }

  private recordTyping(text: string): void {
    this.pruneExpired();
    this.activeTyping.push({ text, expiresAt: this.now() + this.typingTtlMs });
  }

  isTypingPrefix(text: string): boolean {
    if (this.activeTyping.length === 0) return false;
    this.pruneExpired();
    for (const item of this.activeTyping) {
      if (item.text.startsWith(text)) {
        return true;
      }
    }
    return false;
  }

  translateTypeText(text: string): string {
    if (typeof text !== 'string' || !text.trim()) return text;
    const key = normalizeLookupText(text);
    const hit =
      this.typeTextMap.get(key) ?? this.typeTextNoWrapMap.get(key.replace(/[\s\u3000]+/g, ''));
    const result = hit ?? text;
    this.recordTyping(result);
    return result;
  }

  translateStaticText(text: string): string {
    if (typeof text !== 'string' || !text.trim()) return text;
    if (text.startsWith(STORY_TAG_MARKER)) return text;
    if (PURE_NUMERIC_OR_PUNCT_RE.test(text)) return text;
    if (this.isTypingPrefix(text)) return text;

    const cached = this.staticCache.get(text);
    if (cached !== undefined) return cached === null ? text : cached;

    const key = normalizeLookupText(text);
    const exactHit = this.commonMap.get(key) ?? this.typeTextMap.get(key) ?? null;
    let hit: string | null = exactHit;
    if (hit === null) {
      const compact = key.replace(/[\s\u3000]+/g, '');
      const compactHit = this.commonNoWrapMap.get(compact) ?? this.typeTextNoWrapMap.get(compact) ?? null;
      if (compactHit !== null) {
        // Never inject line breaks from wrapped UI button labels (e.g. `ライブスキル\n生成`)
        // into single-line inline strings (e.g. skill rich-text spans followed by `/`).
        hit = !key.includes('\n') && compactHit.includes('\n') ? collapseInjectedNewlines(compactHit) : compactHit;
      }
    }

    if (this.staticCache.size >= 4000) this.staticCache.clear();
    this.staticCache.set(text, hit);
    return hit ?? text;
  }
}
