import { normalizeLookupText } from './normalize';
import { STORY_TAG_MARKER } from './text-matcher';

export type BilingualMode = 'off' | 'in-box' | 'float-jp' | 'bottom-cn';

export interface BilingualConfig {
  mode: BilingualMode;
  /** Japanese font size multiplier relative to base dialog fontSize in `in-box` mode (0.50 - 0.85) */
  inBoxJpScale: number;
  /** Chinese font size multiplier relative to base dialog fontSize in `in-box` mode (0.75 - 1.05) */
  inBoxCnScale: number;
  /** Font size (px) for the floating Japanese DOM bar in `float-jp` mode (12 - 24) */
  floatJpFontSize: number;
  /** Font size (px) for the bottom Chinese cinema subtitle bar in `bottom-cn` mode (16 - 34) */
  bottomCnFontSize: number;
  /** Background opacity (0.45 - 0.98) for DOM subtitle overlays */
  overlayOpacity: number;
  /** Whether to show a one-click Copy button on the floating JP bar */
  showCopyButton: boolean;
  /** In `bottom-cn` mode, prefer placing the bar just outside the bottom of the canvas when viewport space permits */
  bottomOutsideCanvas: boolean;
  /** Secondary subtitle typewriter speed in characters per second (5 - 60, default 18) */
  typewriterCps: number;
  /** Scale secondary typewriter interval proportionally so total duration matches main text */
  syncDurationToMain: boolean;
}

export interface BilingualPair {
  jp: string;
  zh: string;
  speaker?: string;
}

export interface InBoxLayoutInput {
  jp: string;
  cn: string;
  baseFontSize: number;
  baseLineHeight: number;
  maxWidth: number;
  maxHeight: number;
  jpScale?: number;
  cnScale?: number;
  measureLine?: (text: string, fontSize: number) => number;
}

export interface InBoxLayoutResult {
  jpText: string;
  cnText: string;
  jpFontSize: number;
  jpLineHeight: number;
  jpOffsetY: number;
  cnFontSize: number;
  cnLineHeight: number;
  cnOffsetY: number;
  totalHeight: number;
}

export const BILINGUAL_STORAGE_KEY = 'sczh:bilingualConfig';

export const DEFAULT_BILINGUAL_CONFIG: BilingualConfig = {
  mode: 'off',
  inBoxJpScale: 0.68,
  inBoxCnScale: 0.92,
  floatJpFontSize: 15,
  bottomCnFontSize: 23,
  overlayOpacity: 0.82,
  showCopyButton: true,
  bottomOutsideCanvas: true,
  typewriterCps: 18,
  syncDurationToMain: true,
};

export function getTypewriterIntervalMs(cps: number): number {
  const safeCps = clamp(cps, 5, 60, DEFAULT_BILINGUAL_CONFIG.typewriterCps);
  return Math.max(16, Math.round(1000 / safeCps));
}

/**
 * Computes a flicker-free independent timer interval (ms/char) so the secondary subtitle
 * finishes in roughly the same total duration as the primary text.
 */
export function computeScaledTypewriterIntervalMs(options: {
  mainText: string;
  secondaryText: string;
  mainMsPerChar?: number;
  fallbackCps?: number;
}): number {
  const mainLen = Array.from(options.mainText.replace(/\s+/g, '')).length;
  const secLen = Array.from(options.secondaryText).length;
  if (secLen <= 1) return 16;
  const msPerMain =
    typeof options.mainMsPerChar === 'number' && Number.isFinite(options.mainMsPerChar)
      ? Math.min(180, Math.max(12, options.mainMsPerChar))
      : getTypewriterIntervalMs(options.fallbackCps ?? DEFAULT_BILINGUAL_CONFIG.typewriterCps);
  const totalMs = Math.max(160, Math.max(1, mainLen) * msPerMain);
  return Math.min(220, Math.max(16, Math.round(totalMs / secLen)));
}

function clamp(val: number, min: number, max: number, fallback: number): number {
  if (typeof val !== 'number' || !Number.isFinite(val)) return fallback;
  return Math.min(max, Math.max(min, val));
}

function isValidMode(v: unknown): v is BilingualMode {
  return v === 'off' || v === 'in-box' || v === 'float-jp' || v === 'bottom-cn';
}

export function sanitizeBilingualConfig(raw?: Partial<BilingualConfig> | null): BilingualConfig {
  const src = raw ?? {};
  return {
    mode: isValidMode(src.mode) ? src.mode : DEFAULT_BILINGUAL_CONFIG.mode,
    inBoxJpScale: clamp(src.inBoxJpScale ?? DEFAULT_BILINGUAL_CONFIG.inBoxJpScale, 0.5, 0.85, 0.68),
    inBoxCnScale: clamp(src.inBoxCnScale ?? DEFAULT_BILINGUAL_CONFIG.inBoxCnScale, 0.75, 1.05, 0.92),
    floatJpFontSize: Math.round(
      clamp(src.floatJpFontSize ?? DEFAULT_BILINGUAL_CONFIG.floatJpFontSize, 12, 24, 15),
    ),
    bottomCnFontSize: Math.round(
      clamp(src.bottomCnFontSize ?? DEFAULT_BILINGUAL_CONFIG.bottomCnFontSize, 16, 34, 23),
    ),
    overlayOpacity: clamp(
      src.overlayOpacity ?? DEFAULT_BILINGUAL_CONFIG.overlayOpacity,
      0.45,
      0.98,
      0.82,
    ),
    showCopyButton:
      typeof src.showCopyButton === 'boolean'
        ? src.showCopyButton
        : DEFAULT_BILINGUAL_CONFIG.showCopyButton,
    bottomOutsideCanvas:
      typeof src.bottomOutsideCanvas === 'boolean'
        ? src.bottomOutsideCanvas
        : DEFAULT_BILINGUAL_CONFIG.bottomOutsideCanvas,
    typewriterCps: Math.round(
      clamp(src.typewriterCps ?? DEFAULT_BILINGUAL_CONFIG.typewriterCps, 5, 60, 18),
    ),
    syncDurationToMain:
      typeof src.syncDurationToMain === 'boolean'
        ? src.syncDurationToMain
        : DEFAULT_BILINGUAL_CONFIG.syncDurationToMain,
  };
}

export function loadBilingualConfig(): BilingualConfig {
  try {
    if (typeof localStorage === 'undefined') return { ...DEFAULT_BILINGUAL_CONFIG };
    const raw = localStorage.getItem(BILINGUAL_STORAGE_KEY);
    if (!raw) return { ...DEFAULT_BILINGUAL_CONFIG };
    return sanitizeBilingualConfig(JSON.parse(raw) as Partial<BilingualConfig>);
  } catch {
    return { ...DEFAULT_BILINGUAL_CONFIG };
  }
}

export function saveBilingualConfig(config: BilingualConfig): void {
  try {
    if (typeof localStorage === 'undefined') return;
    localStorage.setItem(BILINGUAL_STORAGE_KEY, JSON.stringify(sanitizeBilingualConfig(config)));
  } catch {
    // Ignore storage quota or privacy restrictions
  }
}

function stripLeadingMarker(text: string): string {
  return text.startsWith(STORY_TAG_MARKER) ? text.slice(STORY_TAG_MARKER.length) : text;
}

function compactKey(text: string): string {
  return text.replace(/[\s\u3000]+/g, '');
}

/**
 * Stores bilingual (Japanese <-> Chinese) dialogue pairs and user display settings
 * without polluting game story strings or in-game dialogue logs.
 */
export class BilingualStore {
  private config: BilingualConfig;
  private listeners = new Set<(config: BilingualConfig) => void>();
  private byZh = new Map<string, BilingualPair>();
  private byJp = new Map<string, BilingualPair>();
  private byCompactZh = new Map<string, BilingualPair>();
  private byCompactJp = new Map<string, BilingualPair>();
  private currentStoryPairs: Array<{ pair: BilingualPair; compactZh: string; compactJp: string }> = [];
  private lastStoryCursor = -1;
  private readonly maxEntries: number;

  constructor(options: { initialConfig?: Partial<BilingualConfig>; maxEntries?: number } = {}) {
    this.config = options.initialConfig
      ? sanitizeBilingualConfig(options.initialConfig)
      : loadBilingualConfig();
    this.maxEntries = options.maxEntries ?? 2400;
  }

  beginStory(): void {
    this.currentStoryPairs = [];
    this.lastStoryCursor = -1;
  }

  getConfig(): BilingualConfig {
    return { ...this.config };
  }

  getMode(): BilingualMode {
    return this.config.mode;
  }

  updateConfig(patch: Partial<BilingualConfig>): BilingualConfig {
    this.config = sanitizeBilingualConfig({ ...this.config, ...patch });
    saveBilingualConfig(this.config);
    for (const listener of this.listeners) {
      try {
        listener(this.getConfig());
      } catch {
        // Isolate subscriber errors
      }
    }
    return this.getConfig();
  }

  subscribe(listener: (config: BilingualConfig) => void): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  registerPair(rawJp: string, rawZh: string, speaker?: string): void {
    const jp = normalizeLookupText(stripLeadingMarker(rawJp));
    const zh = normalizeLookupText(stripLeadingMarker(rawZh));
    if (!jp || !zh || jp === zh) return;

    const pair: BilingualPair = { jp, zh, speaker: speaker?.trim() || undefined };
    this.byZh.set(zh, pair);
    this.byJp.set(jp, pair);

    const cZh = compactKey(zh);
    const cJp = compactKey(jp);
    if (cZh) this.byCompactZh.set(cZh, pair);
    if (cJp) this.byCompactJp.set(cJp, pair);
    if (cZh && cJp) {
      this.currentStoryPairs.push({ pair, compactZh: cZh, compactJp: cJp });
      if (this.currentStoryPairs.length > 400) {
        this.currentStoryPairs.shift();
      }
    }

    this.pruneIfNeeded();
  }

  lookup(rawText: string): BilingualPair | null {
    if (typeof rawText !== 'string' || !rawText.trim()) return null;
    const norm = normalizeLookupText(stripLeadingMarker(rawText));
    if (!norm) return null;

    const direct = this.byZh.get(norm) ?? this.byJp.get(norm);
    if (direct) return direct;

    const compact = compactKey(norm);
    if (!compact) return null;
    return this.byCompactZh.get(compact) ?? this.byCompactJp.get(compact) ?? null;
  }

  /**
   * Resolves either an exact dialogue line or an in-progress typewriter prefix
   * from the currently loaded story so bilingual overlays react from the very first character.
   */
  lookupWithPrefix(
    rawText: string,
  ): { pair: BilingualPair; isExact: boolean; ratio: number } | null {
    if (typeof rawText !== 'string' || !rawText.trim()) return null;
    if (this.byZh.size === 0 && this.currentStoryPairs.length === 0) return null;
    const norm = normalizeLookupText(stripLeadingMarker(rawText));
    if (!norm) return null;
    const compact = compactKey(norm);

    const exact =
      this.byZh.get(norm) ??
      this.byJp.get(norm) ??
      (compact ? this.byCompactZh.get(compact) ?? this.byCompactJp.get(compact) : undefined) ??
      null;
    if (exact) {
      // Advance sequential cursor when an exact match belongs to currentStoryPairs
      const idx = this.currentStoryPairs.findIndex((e) => e.pair === exact);
      if (idx >= 0) this.lastStoryCursor = idx;
      return { pair: exact, isExact: true, ratio: 1 };
    }

    if (compact.length < 1 || this.currentStoryPairs.length === 0) return null;

    // Fast path for the very first character(s): check the immediate next sequential line first
    const nextIdx = this.lastStoryCursor + 1;
    if (nextIdx >= 0 && nextIdx < this.currentStoryPairs.length) {
      const nextEntry = this.currentStoryPairs[nextIdx];
      if (nextEntry.compactZh.startsWith(compact)) {
        const ratio = Math.min(1, compact.length / Math.max(1, nextEntry.compactZh.length));
        return { pair: nextEntry.pair, isExact: false, ratio };
      }
      if (nextEntry.compactJp.startsWith(compact)) {
        const ratio = Math.min(1, compact.length / Math.max(1, nextEntry.compactJp.length));
        return { pair: nextEntry.pair, isExact: false, ratio };
      }
    }

    if (compact.length < 2) return null;

    let zhMatch: { pair: BilingualPair; compactZh: string; compactJp: string } | null = null;
    let zhMatches = 0;
    for (const entry of this.currentStoryPairs) {
      if (entry.compactZh.startsWith(compact)) {
        zhMatch = entry;
        zhMatches += 1;
        if (zhMatches > 1 && compact.length < 5) break;
      }
    }
    if (zhMatch && (zhMatches === 1 || compact.length >= 5)) {
      const ratio = Math.min(1, compact.length / Math.max(1, zhMatch.compactZh.length));
      return { pair: zhMatch.pair, isExact: false, ratio };
    }

    let jpMatch: { pair: BilingualPair; compactZh: string; compactJp: string } | null = null;
    let jpMatches = 0;
    for (const entry of this.currentStoryPairs) {
      if (entry.compactJp.startsWith(compact)) {
        jpMatch = entry;
        jpMatches += 1;
        if (jpMatches > 1 && compact.length < 5) break;
      }
    }
    if (jpMatch && (jpMatches === 1 || compact.length >= 5)) {
      const ratio = Math.min(1, compact.length / Math.max(1, jpMatch.compactJp.length));
      return { pair: jpMatch.pair, isExact: false, ratio };
    }

    return null;
  }

  size(): number {
    return this.byZh.size;
  }

  clearPairs(): void {
    this.byZh.clear();
    this.byJp.clear();
    this.byCompactZh.clear();
    this.byCompactJp.clear();
    this.currentStoryPairs = [];
    this.lastStoryCursor = -1;
  }

  private pruneIfNeeded(): void {
    if (this.byZh.size <= this.maxEntries) return;
    const dropCount = Math.floor(this.maxEntries * 0.25);
    let dropped = 0;
    for (const [k, pair] of this.byZh) {
      this.byZh.delete(k);
      this.byJp.delete(pair.jp);
      this.byCompactZh.delete(compactKey(pair.zh));
      this.byCompactJp.delete(compactKey(pair.jp));
      dropped += 1;
      if (dropped >= dropCount) break;
    }
  }
}

/**
 * Fallback visual width estimator when Canvas 2D measurement is unavailable (e.g. Node tests).
 */
export function estimateTextWidth(text: string, fontSize: number): number {
  let width = 0;
  for (const ch of text) {
    const code = ch.charCodeAt(0);
    if (code <= 0x7f) {
      width += fontSize * 0.56;
    } else if (code >= 0xff61 && code <= 0xff9f) {
      width += fontSize * 0.58;
    } else {
      width += fontSize * 1.02;
    }
  }
  return width;
}

function splitNonEmptyLines(text: string): string[] {
  const normalized = text.replace(/\r\n?/g, '\n');
  const raw = normalized.split('\n').map((l) => l.trimEnd());
  const nonEmpty = raw.filter((l) => l.trim().length > 0);
  return nonEmpty.length > 0 ? nonEmpty : [normalized.trim()];
}

function softWrapLines(
  lines: readonly string[],
  fontSize: number,
  maxWidth: number,
  measure: (text: string, fontSize: number) => number,
): string[] {
  const out: string[] = [];
  for (const line of lines) {
    if (measure(line, fontSize) <= maxWidth) {
      out.push(line);
      continue;
    }
    let current = '';
    for (const ch of line) {
      const next = current + ch;
      if (current && measure(next, fontSize) > maxWidth) {
        out.push(current);
        current = ch;
      } else {
        current = next;
      }
    }
    if (current) out.push(current);
  }
  return out;
}

/**
 * Computes pixel-safe two-layer ("JP on top, CN below") font sizes, line heights,
 * soft wrapping, and Y offsets so dialogue text never overflows the original white dialog box.
 */
export function computeInBoxLayout(input: InBoxLayoutInput): InBoxLayoutResult {
  const baseFont = Math.max(12, input.baseFontSize);
  const baseLine = Math.max(baseFont * 1.15, input.baseLineHeight);
  const maxWidth = Math.max(160, input.maxWidth);
  const maxHeight = Math.max(baseLine * 2.4, input.maxHeight);
  const measure = input.measureLine ?? estimateTextWidth;

  const jpScale = clamp(input.jpScale ?? DEFAULT_BILINGUAL_CONFIG.inBoxJpScale, 0.5, 0.85, 0.68);
  const cnScale = clamp(input.cnScale ?? DEFAULT_BILINGUAL_CONFIG.inBoxCnScale, 0.75, 1.05, 0.92);

  let jpLines = splitNonEmptyLines(input.jp);
  let cnLines = splitNonEmptyLines(input.cn);

  const minJpFont = Math.max(11, Math.floor(baseFont * 0.48));
  const minCnFont = Math.max(14, Math.floor(baseFont * 0.68));

  let jpFontSize = Math.max(minJpFont, Math.round(baseFont * jpScale));
  let cnFontSize = Math.max(minCnFont, Math.round(baseFont * cnScale));

  // 1. Horizontal fit for Japanese: shrink down to minJpFont, then soft-wrap if still too wide
  while (jpFontSize > minJpFont && jpLines.some((l) => measure(l, jpFontSize) > maxWidth)) {
    jpFontSize -= 1;
  }
  if (jpLines.some((l) => measure(l, jpFontSize) > maxWidth)) {
    jpLines = softWrapLines(jpLines, jpFontSize, maxWidth, measure);
  }

  // 2. Horizontal fit for Chinese: shrink down to minCnFont, then soft-wrap if still too wide
  while (cnFontSize > minCnFont && cnLines.some((l) => measure(l, cnFontSize) > maxWidth)) {
    cnFontSize -= 1;
  }
  if (cnLines.some((l) => measure(l, cnFontSize) > maxWidth)) {
    cnLines = softWrapLines(cnLines, cnFontSize, maxWidth, measure);
  }

  // 3. Vertical fit inside dialog box safe height
  let jpLineHeight = Math.round(jpFontSize * 1.24);
  let cnLineHeight = Math.round(cnFontSize * 1.22);
  let gap = Math.max(4, Math.round(baseFont * 0.24));

  const calcTotal = () => jpLines.length * jpLineHeight + gap + cnLines.length * cnLineHeight;

  if (calcTotal() > maxHeight) {
    // First tighten line leading and gap while keeping readability
    jpLineHeight = Math.round(jpFontSize * 1.14);
    cnLineHeight = Math.round(cnFontSize * 1.14);
    gap = Math.max(3, Math.round(baseFont * 0.14));
  }

  if (calcTotal() > maxHeight) {
    // Proportional shrink so vertical stack is guaranteed <= maxHeight
    const ratio = maxHeight / calcTotal();
    jpFontSize = Math.max(10, Math.floor(jpFontSize * ratio));
    cnFontSize = Math.max(12, Math.floor(cnFontSize * ratio));
    jpLineHeight = Math.max(11, Math.floor(jpLineHeight * ratio));
    cnLineHeight = Math.max(13, Math.floor(cnLineHeight * ratio));
    gap = Math.max(2, Math.floor(gap * ratio));
  }

  const totalHeight = calcTotal();
  // Shift up slightly into the top padding below the nameplate border so 4-line layouts sit centered
  const topShift =
    jpLines.length + cnLines.length >= 4
      ? -Math.round(baseLine * 0.22)
      : jpLines.length + cnLines.length === 3
        ? -Math.round(baseLine * 0.12)
        : 0;

  const jpOffsetY = topShift;
  const cnOffsetY = jpOffsetY + jpLines.length * jpLineHeight + gap;

  return {
    jpText: jpLines.join('\n'),
    cnText: cnLines.join('\n'),
    jpFontSize,
    jpLineHeight,
    jpOffsetY,
    cnFontSize,
    cnLineHeight,
    cnOffsetY,
    totalHeight,
  };
}
