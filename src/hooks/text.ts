import {
  type BilingualConfig,
  type BilingualPair,
  computeInBoxLayout,
  computeScaledTypewriterIntervalMs,
  estimateTextWidth,
  getTypewriterIntervalMs,
} from '../core/bilingual';
import { PixiTextMatcher, STORY_TAG_MARKER } from '../core/text-matcher';
import { SCZH_FONTS_READY_EVENT } from './font';
import type { HookContext, HookInstallResult } from './types';

interface EzgTextStyleLike {
  fontSize?: number | string;
  lineHeight?: number;
  fontFamily?: string | string[];
  fill?: unknown;
  align?: string;
  wordWrap?: boolean;
  wordWrapWidth?: number;
  [key: string]: unknown;
}

interface EzgContainerLike {
  visible?: boolean;
  worldVisible?: boolean;
  alpha?: number;
  destroyed?: boolean;
  parent?: EzgContainerLike | null;
  addChild?: (child: unknown) => unknown;
  removeChild?: (child: unknown) => unknown;
}

interface EzgTextProto extends EzgContainerLike {
  typeText?: (text: unknown, ...rest: unknown[]) => unknown;
  updateText?: (respectDirty?: boolean) => unknown;
  _text?: string;
  text?: string;
  dirty?: boolean;
  x?: number;
  y?: number;
  position?: { x: number; y: number };
  anchor?: { x?: number; y?: number; set?: (x: number, y?: number) => void };
  style?: EzgTextStyleLike;
}

interface EzgTextCtor {
  prototype?: EzgTextProto;
  new (text?: string, style?: Record<string, unknown>): EzgTextProto;
}

interface EzgLike {
  Text?: EzgTextCtor;
  TextMetrics?: {
    _fonts?: Record<string, unknown>;
  };
}

interface SavedBaseTextState {
  fontSize: number;
  lineHeight: number;
  hasLineHeight: boolean;
  wordWrap?: boolean;
  wordWrapWidth?: number;
  y: number;
}

let sharedMeasureCtx: CanvasRenderingContext2D | null | undefined;

function getMeasureContext(): CanvasRenderingContext2D | null {
  if (sharedMeasureCtx !== undefined) return sharedMeasureCtx;
  if (typeof document === 'undefined') {
    sharedMeasureCtx = null;
    return null;
  }
  try {
    const c = document.createElement('canvas');
    sharedMeasureCtx = c.getContext('2d');
  } catch {
    sharedMeasureCtx = null;
  }
  return sharedMeasureCtx;
}

function measureWithFont(text: string, fontSize: number, fontFamily: string): number {
  const ctx2d = getMeasureContext();
  if (!ctx2d) return estimateTextWidth(text, fontSize);
  try {
    ctx2d.font = `${fontSize}px ${fontFamily}`;
    const w = ctx2d.measureText(text).width;
    return Number.isFinite(w) && w > 0 ? w : estimateTextWidth(text, fontSize);
  } catch {
    return estimateTextWidth(text, fontSize);
  }
}

function parseNumericFontSize(val: number | string | undefined, fallback = 24): number {
  if (typeof val === 'number' && Number.isFinite(val) && val > 0) return val;
  if (typeof val === 'string') {
    const m = val.match(/(\d+(?:\.\d+)?)/);
    if (m) {
      const n = Number(m[1]);
      if (Number.isFinite(n) && n > 0) return n;
    }
  }
  return fallback;
}

function getFontFamilyString(val: string | string[] | undefined): string {
  if (Array.isArray(val) && val.length > 0) return val.join(', ');
  if (typeof val === 'string' && val.trim()) return val;
  return '"HummingStd-E", "UDKakugo_SmallPr6-B", "Microsoft YaHei", sans-serif';
}

function getObjY(obj: EzgTextProto): number {
  if (typeof obj.y === 'number' && Number.isFinite(obj.y)) return obj.y;
  if (obj.position && typeof obj.position.y === 'number') return obj.position.y;
  return 0;
}

function setObjY(obj: EzgTextProto, y: number): void {
  if (typeof obj.y === 'number') {
    obj.y = y;
  } else if (obj.position && typeof obj.position.y === 'number') {
    obj.position.y = y;
  }
}

function getObjX(obj: EzgTextProto): number {
  if (typeof obj.x === 'number' && Number.isFinite(obj.x)) return obj.x;
  if (obj.position && typeof obj.position.x === 'number') return obj.position.x;
  return 0;
}

function setObjX(obj: EzgTextProto, x: number): void {
  if (typeof obj.x === 'number') {
    obj.x = x;
  } else if (obj.position && typeof obj.position.x === 'number') {
    obj.position.x = x;
  }
}

function isDisplayObjectVisible(obj: EzgContainerLike | null | undefined): boolean {
  let cur: EzgContainerLike | null | undefined = obj;
  let hops = 0;
  while (cur && hops < 12) {
    if (cur.destroyed) return false;
    if (cur.visible === false || cur.worldVisible === false) return false;
    if (typeof cur.alpha === 'number' && cur.alpha <= 0.05) return false;
    cur = cur.parent;
    hops += 1;
  }
  return Boolean(obj);
}

export async function installTextHook(ctx: HookContext): Promise<HookInstallResult> {
  const ezg = ctx.modules.AOBA?.value as EzgLike | null;
  const TextCtor = ezg?.Text;
  const proto = TextCtor?.prototype;
  if (!proto || !TextCtor) {
    ctx.diag.setHook('text', 'notFound', 'ezg.Text.prototype unavailable');
    return { name: 'text', status: 'notFound', detail: 'ezg.Text.prototype unavailable' };
  }

  try {
    // Wrap Pixi Text prototypes synchronously FIRST so early boot texts & font-ready tracking
    // are never missed while dictionaries finish downloading on slow networks.
    const matcher = new PixiTextMatcher();
    let wrappedCount = 0;
    let dictsLoaded = false;
    const preDictRefs: WeakRef<EzgTextProto>[] = [];
    const trackedPreDict = new WeakSet<object>();
    let origUpdateTextRef: ((this: EzgTextProto, respectDirty?: boolean) => unknown) | null = null;

    // Bilingual runtime state for Plan 3 (in-box two-layer PixiJS) and Plan 4 (DOM overlays)
    const baseStateMap = new WeakMap<object, SavedBaseTextState>();
    const auxTextMap = new WeakMap<object, EzgTextProto>();
    const auxObjects = new WeakSet<object>();
    interface InBoxSession {
      pairKey: string;
      jpChars: string[];
      fullJp: string;
      fullCn: string;
      cnFontSize: number;
      cnLineHeight: number;
      cnOffsetY: number;
      revealedJp: number;
      lastMainLen: number;
      timer: ReturnType<typeof setInterval> | null;
    }
    const inBoxSessionMap = new WeakMap<object, InBoxSession>();
    let activeBilingual: { target: EzgTextProto; pair: BilingualPair } | null = null;
    let visWatchTimer: ReturnType<typeof setInterval> | null = null;
    let hiddenConsecutiveTicks = 0;
    let inBilingualSync = false;
    let inTypeTextCall = false;
    // Adaptive rolling EMA of the game's actual main-text ms/char (~58ms default ≈ 17 chars/sec)
    let observedMainMsPerChar = 58;
    let lastSampleTarget: object | null = null;
    let lastSampleLen = 0;
    let lastSampleAt = 0;

    const recordMainTypingStep = (target: object, mainCharLen: number): void => {
      const now = Date.now();
      if (lastSampleTarget === target && mainCharLen > lastSampleLen && mainCharLen - lastSampleLen <= 4) {
        const dt = now - lastSampleAt;
        const deltaChars = mainCharLen - lastSampleLen;
        if (dt >= 12 && dt <= 350) {
          const sampleMsPerChar = Math.min(160, Math.max(12, dt / deltaChars));
          observedMainMsPerChar = observedMainMsPerChar * 0.72 + sampleMsPerChar * 0.28;
        }
      }
      lastSampleTarget = target;
      lastSampleLen = mainCharLen;
      lastSampleAt = now;
    };

    const stopSessionTimer = (session: InBoxSession | undefined | null): void => {
      if (session?.timer) {
        clearInterval(session.timer);
        session.timer = null;
      }
    };

    const clearTargetSession = (target: EzgTextProto): void => {
      const existing = inBoxSessionMap.get(target);
      if (existing) {
        stopSessionTimer(existing);
        inBoxSessionMap.delete(target);
      }
    };

    const writeAuxText = (aux: EzgTextProto, text: string): void => {
      const tagged = `${STORY_TAG_MARKER}${text}`;
      if ('text' in aux) {
        if (aux.text !== tagged) aux.text = tagged;
      } else if (aux._text !== tagged) {
        aux._text = tagged;
      }
    };
    // Burst detector to avoid misidentifying dialogue Log list rows as active dialog box
    let burstWindowStart = 0;
    const burstTargets = new Set<object>();
    const burstTexts = new Set<string>();
    const isLogBurst = (target: object, pairZh: string): boolean => {
      const now = Date.now();
      if (now - burstWindowStart > 80) {
        burstWindowStart = now;
        burstTargets.clear();
        burstTexts.clear();
      }
      burstTargets.add(target);
      burstTexts.add(pairZh);
      return burstTargets.size >= 3 && burstTexts.size >= 3;
    };

    const ensureBaseState = (target: EzgTextProto): SavedBaseTextState => {
      let saved = baseStateMap.get(target);
      if (!saved) {
        const fontSize = parseNumericFontSize(target.style?.fontSize, 24);
        const hasLineHeight =
          typeof target.style?.lineHeight === 'number' && target.style.lineHeight > 0;
        const lineHeight = hasLineHeight
          ? (target.style!.lineHeight as number)
          : Math.round(fontSize * 1.38);
        saved = {
          fontSize,
          lineHeight,
          hasLineHeight,
          wordWrap: target.style?.wordWrap,
          wordWrapWidth: target.style?.wordWrapWidth,
          y: getObjY(target),
        };
        baseStateMap.set(target, saved);
      }
      return saved;
    };

    const restoreBaseStyle = (target: EzgTextProto): void => {
      clearTargetSession(target);
      const saved = baseStateMap.get(target);
      if (saved) {
        if (target.style) {
          target.style.fontSize = saved.fontSize;
          if (saved.hasLineHeight) {
            target.style.lineHeight = saved.lineHeight;
          } else {
            delete target.style.lineHeight;
          }
        }
        setObjY(target, saved.y);
      }
      const aux = auxTextMap.get(target);
      if (aux) {
        aux.visible = false;
      }
    };

    const stopVisWatcher = (): void => {
      hiddenConsecutiveTicks = 0;
      if (visWatchTimer) {
        clearInterval(visWatchTimer);
        visWatchTimer = null;
      }
    };

    const hideAllBilingualVisuals = (): void => {
      if (activeBilingual) {
        clearTargetSession(activeBilingual.target);
        const aux = auxTextMap.get(activeBilingual.target);
        if (aux) aux.visible = false;
      }
      ctx.bilingualOverlay?.hide();
    };

    const startVisWatcher = (): void => {
      hiddenConsecutiveTicks = 0;
      if (visWatchTimer || typeof setInterval === 'undefined') return;
      visWatchTimer = setInterval(() => {
        if (!activeBilingual) {
          stopVisWatcher();
          return;
        }
        const { target } = activeBilingual;
        const visible = isDisplayObjectVisible(target);
        const hasContent =
          typeof target._text === 'string'
            ? target._text.trim().length > 0
            : typeof target.text === 'string'
              ? target.text.trim().length > 0
              : true;

        const cfg = ctx.bilingual?.getConfig();
        if (!cfg || cfg.mode === 'off' || target.destroyed) {
          hideAllBilingualVisuals();
          activeBilingual = null;
          stopVisWatcher();
          return;
        }

        if (!visible || !hasContent) {
          // Require 2 consecutive hidden ticks (~240ms) so transient fade-in frames never kill an active typewriter
          hiddenConsecutiveTicks += 1;
          if (hiddenConsecutiveTicks >= 2) {
            hideAllBilingualVisuals();
            if (!hasContent) {
              activeBilingual = null;
              stopVisWatcher();
            }
          }
          return;
        }

        hiddenConsecutiveTicks = 0;
        if (cfg.mode === 'in-box') {
          const aux = auxTextMap.get(target);
          if (aux) {
            aux.visible = true;
            if (typeof target.alpha === 'number') aux.alpha = target.alpha;
          }
        } else {
          ctx.bilingualOverlay?.syncPosition();
        }
      }, 120);
    };

    const sliceByRatio = (full: string, ratio: number): string => {
      if (ratio >= 0.995) return full;
      if (ratio <= 0) return '';
      const chars = Array.from(full);
      const count = Math.max(1, Math.min(chars.length, Math.ceil(chars.length * ratio)));
      return chars.slice(0, count).join('');
    };

    const resolveInBoxIntervalMs = (session: InBoxSession, cfg: BilingualConfig): number => {
      if (cfg.syncDurationToMain) {
        return computeScaledTypewriterIntervalMs({
          mainText: session.fullCn,
          secondaryText: session.fullJp,
          mainMsPerChar: observedMainMsPerChar,
          fallbackCps: cfg.typewriterCps,
        });
      }
      return getTypewriterIntervalMs(cfg.typewriterCps);
    };

    const startSessionTypewriter = (
      target: EzgTextProto,
      session: InBoxSession,
      auxRef: EzgTextProto,
      cfg: BilingualConfig,
    ): void => {
      if (session.timer || session.revealedJp >= session.jpChars.length || typeof setInterval === 'undefined') {
        return;
      }
      session.timer = setInterval(() => {
        if (inBoxSessionMap.get(target) !== session || auxRef.destroyed || target.destroyed) {
          stopSessionTimer(session);
          return;
        }
        session.revealedJp += 1;
        const nextSlice =
          session.revealedJp >= session.jpChars.length
            ? session.fullJp
            : session.jpChars.slice(0, session.revealedJp).join('');
        writeAuxText(auxRef, nextSlice);
        if (session.revealedJp >= session.jpChars.length) {
          stopSessionTimer(session);
        }
      }, resolveInBoxIntervalMs(session, cfg));
    };

    const applyInBoxRender = (
      target: EzgTextProto,
      pair: BilingualPair,
      cfg: BilingualConfig,
      options: { animate?: boolean; forceReset?: boolean; mainCharLen?: number } = {},
    ): string => {
      const pairKey = `${pair.jp}\0${pair.zh}`;
      const base = ensureBaseState(target);
      const existing = inBoxSessionMap.get(target);

      // Fast path: same sentence already running in-box -> NEVER touch aux.style or aux.text mid-render (zero flicker!)
      if (!options.forceReset && existing && existing.pairKey === pairKey) {
        if (target.style) {
          if (target.style.fontSize !== existing.cnFontSize) target.style.fontSize = existing.cnFontSize;
          if (target.style.lineHeight !== existing.cnLineHeight) target.style.lineHeight = existing.cnLineHeight;
        }
        const desiredY = base.y + existing.cnOffsetY;
        if (getObjY(target) !== desiredY) setObjY(target, desiredY);

        const curLen = options.mainCharLen ?? 0;
        const fullCnChars = Array.from(existing.fullCn).length;
        const aux = auxTextMap.get(target);
        if (curLen >= fullCnChars && curLen - existing.lastMainLen >= 6 && existing.revealedJp < existing.jpChars.length) {
          // User clicked skip / fast-forward: finish JP immediately
          stopSessionTimer(existing);
          existing.revealedJp = existing.jpChars.length;
          if (aux && !aux.destroyed) writeAuxText(aux, existing.fullJp);
        } else if (
          existing.revealedJp < existing.jpChars.length &&
          !existing.timer &&
          aux &&
          !aux.destroyed
        ) {
          // Self-healing watchdog: ensure timer is always active until JP finishes
          startSessionTypewriter(target, existing, aux, cfg);
        }
        existing.lastMainLen = Math.max(existing.lastMainLen, curLen);
        return `${STORY_TAG_MARKER}${existing.fullCn}`;
      }

      clearTargetSession(target);

      const fontFamily = getFontFamilyString(target.style?.fontFamily);
      const maxWidth =
        typeof base.wordWrapWidth === 'number' && base.wordWrapWidth >= 240
          ? base.wordWrapWidth
          : Math.round(base.fontSize * 30);
      const maxHeight = Math.round(base.lineHeight * 3.15);

      const layout = computeInBoxLayout({
        jp: pair.jp,
        cn: pair.zh,
        baseFontSize: base.fontSize,
        baseLineHeight: base.lineHeight,
        maxWidth,
        maxHeight,
        jpScale: cfg.inBoxJpScale,
        cnScale: cfg.inBoxCnScale,
        measureLine: (line, sz) => measureWithFont(line, sz, fontFamily),
      });

      // Apply adaptive Chinese style to primary Pixi text object
      if (target.style) {
        target.style.fontSize = layout.cnFontSize;
        target.style.lineHeight = layout.cnLineHeight;
      }
      setObjY(target, base.y + layout.cnOffsetY);

      // Create or reuse sibling Japanese Pixi text object inside same parent container
      let aux = auxTextMap.get(target);
      if ((!aux || aux.destroyed) && target.parent && typeof target.parent.addChild === 'function') {
        try {
          aux = new TextCtor('', {
            fontFamily,
            fontSize: layout.jpFontSize,
            lineHeight: layout.jpLineHeight,
            fill: '#5c6f82',
            align: target.style?.align ?? 'left',
          });
          target.parent.addChild(aux);
          auxTextMap.set(target, aux);
          auxObjects.add(aux);
        } catch {
          aux = undefined;
        }
      }

      const jpChars = Array.from(layout.jpText);
      const shouldAnimate = Boolean(options.animate) && jpChars.length > 1 && typeof setInterval !== 'undefined';
      const initialCount = shouldAnimate ? 1 : jpChars.length;

      const session: InBoxSession = {
        pairKey,
        jpChars,
        fullJp: layout.jpText,
        fullCn: layout.cnText,
        cnFontSize: layout.cnFontSize,
        cnLineHeight: layout.cnLineHeight,
        cnOffsetY: layout.cnOffsetY,
        revealedJp: initialCount,
        lastMainLen: options.mainCharLen ?? 0,
        timer: null,
      };
      inBoxSessionMap.set(target, session);

      if (aux && !aux.destroyed) {
        if (aux.style) {
          aux.style.fontSize = layout.jpFontSize;
          aux.style.lineHeight = layout.jpLineHeight;
          aux.style.fill = '#5c6f82';
        }
        setObjX(aux, getObjX(target));
        setObjY(aux, base.y + layout.jpOffsetY);
        if (target.anchor && aux.anchor && typeof aux.anchor.set === 'function') {
          aux.anchor.set(target.anchor.x ?? 0, target.anchor.y ?? 0);
        }
        writeAuxText(
          aux,
          initialCount >= jpChars.length ? layout.jpText : jpChars.slice(0, initialCount).join(''),
        );
        aux.visible = true;
        aux.alpha = typeof target.alpha === 'number' ? target.alpha : 1;

        if (shouldAnimate) {
          startSessionTypewriter(target, session, aux, cfg);
        }
      }

      return `${STORY_TAG_MARKER}${layout.cnText}`;
    };

    const setMainTextImmediate = (target: EzgTextProto, text: string): void => {
      inBilingualSync = true;
      try {
        if ('text' in target) {
          target.text = text;
        } else {
          target._text = text;
          target.updateText?.(false);
        }
      } finally {
        inBilingualSync = false;
      }
    };

    // React immediately when user switches bilingual mode or drags sliders in panel
    ctx.bilingual?.subscribe((cfg) => {
      if (!activeBilingual) {
        if (cfg.mode === 'off' || cfg.mode === 'in-box') {
          ctx.bilingualOverlay?.hide();
        }
        return;
      }
      const { target, pair } = activeBilingual;
      if (!isDisplayObjectVisible(target)) {
        hideAllBilingualVisuals();
        return;
      }

      if (cfg.mode === 'off') {
        restoreBaseStyle(target);
        ctx.bilingualOverlay?.hide();
        setMainTextImmediate(target, `${STORY_TAG_MARKER}${pair.zh}`);
        stopVisWatcher();
      } else if (cfg.mode === 'in-box') {
        ctx.bilingualOverlay?.hide();
        const cnDisplay = applyInBoxRender(target, pair, cfg, { animate: false, forceReset: true });
        setMainTextImmediate(target, cnDisplay);
        startVisWatcher();
      } else if (cfg.mode === 'float-jp') {
        restoreBaseStyle(target);
        setMainTextImmediate(target, `${STORY_TAG_MARKER}${pair.zh}`);
        ctx.bilingualOverlay?.showPair(pair, false);
        startVisWatcher();
      } else if (cfg.mode === 'bottom-cn') {
        restoreBaseStyle(target);
        setMainTextImmediate(target, `${STORY_TAG_MARKER}${pair.jp}`);
        ctx.bilingualOverlay?.showPair(pair, false);
        startVisWatcher();
      }
    });

    if (typeof proto.typeText === 'function') {
      const origTypeText = proto.typeText;
      proto.typeText = function (this: EzgTextProto, text: unknown, ...rest: unknown[]) {
        if (typeof text === 'string' && !auxObjects.has(this)) {
          const isStoryTagged = text.startsWith(STORY_TAG_MARKER);
          let nextText = isStoryTagged ? text : matcher.translateTypeText(text);

          if (!isStoryTagged && nextText === text && /[\u3040-\u30ff]/.test(text) && text.trim().length >= 4) {
            ctx.editor?.recordUntranslatedVoice(text);
          } else if (!isStoryTagged && nextText !== text) {
            ctx.bilingual?.registerPair(text, nextText);
          }

          const bilingual = ctx.bilingual;
          let activePairForType: BilingualPair | null = null;
          let activeCfgForType: BilingualConfig | null = null;
          if (bilingual) {
            const cfg = bilingual.getConfig();
            const pair = bilingual.lookup(nextText) ?? bilingual.lookup(text);

            if (pair) {
              // Always track latest active dialogue target even when mode === 'off'
              // so toggling bilingual mode mid-scene updates immediately.
              activeBilingual = { target: this, pair };
              activePairForType = pair;
              activeCfgForType = cfg;
              if (cfg.mode === 'in-box') {
                ctx.bilingualOverlay?.hide();
                // Pre-calculate layout & CN wrapped text for main typewriter without flashing JP yet
                const base = ensureBaseState(this);
                const fontFamily = getFontFamilyString(this.style?.fontFamily);
                const maxWidth =
                  typeof base.wordWrapWidth === 'number' && base.wordWrapWidth >= 240
                    ? base.wordWrapWidth
                    : Math.round(base.fontSize * 30);
                const layout = computeInBoxLayout({
                  jp: pair.jp,
                  cn: pair.zh,
                  baseFontSize: base.fontSize,
                  baseLineHeight: base.lineHeight,
                  maxWidth,
                  maxHeight: Math.round(base.lineHeight * 3.15),
                  jpScale: cfg.inBoxJpScale,
                  cnScale: cfg.inBoxCnScale,
                  measureLine: (line, sz) => measureWithFont(line, sz, fontFamily),
                });
                nextText = `${STORY_TAG_MARKER}${layout.cnText}`;
              } else if (cfg.mode === 'float-jp') {
                restoreBaseStyle(this);
                nextText = `${STORY_TAG_MARKER}${pair.zh}`;
              } else if (cfg.mode === 'bottom-cn') {
                restoreBaseStyle(this);
                nextText = `${STORY_TAG_MARKER}${pair.jp}`;
              } else {
                restoreBaseStyle(this);
                ctx.bilingualOverlay?.hide();
              }
              if (cfg.mode !== 'off') startVisWatcher();
            } else {
              if (activeBilingual?.target === this) {
                restoreBaseStyle(this);
                activeBilingual = null;
                ctx.bilingualOverlay?.hide();
                stopVisWatcher();
              } else if (baseStateMap.has(this)) {
                restoreBaseStyle(this);
              }
            }
          }

          inTypeTextCall = true;
          let result: unknown;
          try {
            result = origTypeText.call(this, nextText, ...rest);
          } finally {
            inTypeTextCall = false;
          }

          if (activePairForType && activeCfgForType && activeCfgForType.mode !== 'off') {
            // If engine cleared `_text` for async typewriter animation, start secondary one-way typewriter from char 1;
            // if engine wrote full text synchronously, show full secondary text immediately.
            const curRaw = typeof this._text === 'string' ? this._text : typeof this.text === 'string' ? this.text : '';
            const curClean = curRaw.startsWith(STORY_TAG_MARKER)
              ? curRaw.slice(STORY_TAG_MARKER.length)
              : curRaw;
            const fullClean = nextText.startsWith(STORY_TAG_MARKER)
              ? nextText.slice(STORY_TAG_MARKER.length)
              : nextText;
            const isAsyncTypewriter = fullClean.length > 1 && curClean.length < fullClean.length;

            if (activeCfgForType.mode === 'in-box') {
              applyInBoxRender(this, activePairForType, activeCfgForType, {
                animate: isAsyncTypewriter,
                forceReset: true,
                mainCharLen: curClean.length,
              });
            } else if (activeCfgForType.mode === 'float-jp' || activeCfgForType.mode === 'bottom-cn') {
              ctx.bilingualOverlay?.showPair(activePairForType, isAsyncTypewriter, observedMainMsPerChar);
            }
          }

          return result;
        }
        return origTypeText.call(this, text, ...rest);
      };
      wrappedCount += 1;
    }

    if (typeof proto.updateText === 'function') {
      const origUpdateText = proto.updateText;
      origUpdateTextRef = origUpdateText;
      const clearMetricsCache = (): void => {
        const metricsCache = ezg?.TextMetrics?._fonts;
        if (metricsCache && typeof metricsCache === 'object') {
          for (const k of Object.keys(metricsCache)) {
            delete metricsCache[k];
          }
        }
      };

      let fontsReady =
        typeof window !== 'undefined' &&
        Boolean((window as unknown as Record<string, unknown>).__SCZH_FONTS_READY__);
      const preFontRefs: WeakRef<EzgTextProto>[] = [];
      const trackedPreFont = new WeakSet<object>();

      // If cached fonts resolved before installTextHook finished fetching CSVs, still flush stale boot metrics
      if (fontsReady) {
        clearMetricsCache();
      }

      if (typeof window !== 'undefined' && !fontsReady && typeof WeakRef === 'function') {
        const onFontsReady = (): void => {
          const allReady = Boolean((window as unknown as Record<string, unknown>).__SCZH_FONTS_READY__);
          if (allReady) fontsReady = true;
          clearMetricsCache();
          const refs = allReady ? preFontRefs.splice(0, preFontRefs.length) : [...preFontRefs];
          for (const ref of refs) {
            const obj = ref.deref();
            if (!obj || obj.destroyed) continue;
            if (typeof obj._text !== 'string' || obj._text.length === 0) continue;
            try {
              obj.dirty = true;
              origUpdateText.call(obj, false);
            } catch {
              // Skip detached/partially-initialized display objects
            }
          }
        };
        window.addEventListener(SCZH_FONTS_READY_EVENT, onFontsReady);
        if (typeof setTimeout === 'function') {
          setTimeout(() => {
            fontsReady = true;
            preFontRefs.length = 0;
            if (typeof window.removeEventListener === 'function') {
              window.removeEventListener(SCZH_FONTS_READY_EVENT, onFontsReady);
            }
          }, 60_000);
        }
      }

      proto.updateText = function (this: EzgTextProto, respectDirty?: boolean) {
        if (!fontsReady && typeof WeakRef === 'function' && preFontRefs.length < 300 && !trackedPreFont.has(this)) {
          trackedPreFont.add(this);
          preFontRefs.push(new WeakRef(this));
        }
        if (!dictsLoaded && typeof WeakRef === 'function' && preDictRefs.length < 200 && !trackedPreDict.has(this)) {
          trackedPreDict.add(this);
          preDictRefs.push(new WeakRef(this));
        }

        if (!inBilingualSync && !auxObjects.has(this) && typeof this._text === 'string' && this._text.length > 0) {
          const isStoryTagged = this._text.startsWith(STORY_TAG_MARKER);
          const bilingual = ctx.bilingual;
          let handledByBilingual = false;

          // Only story-tagged texts may enter bilingual prefix lookup so speaker nameplates
          // and UI buttons can never be hijacked or offset when their text prefixes a future line.
          // Also skip while inside origTypeText so any internal full-text layout measure pass never flashes full JP.
          if (bilingual && isStoryTagged && !inTypeTextCall && bilingual.size() > 0) {
            const hit = bilingual.lookupWithPrefix(this._text);
            if (hit && !isLogBurst(this, hit.pair.zh)) {
              handledByBilingual = true;
              const { pair, ratio } = hit;
              const cfg = bilingual.getConfig();
              activeBilingual = { target: this, pair };
              const cleanNow = this._text.slice(STORY_TAG_MARKER.length);
              const mainCharLen = Array.from(cleanNow).length;
              const isInProgress = ratio < 0.995;
              if (isInProgress) {
                recordMainTypingStep(this, mainCharLen);
              }

              if (cfg.mode === 'in-box') {
                ctx.bilingualOverlay?.hide();
                const fullCnTagged = applyInBoxRender(this, pair, cfg, {
                  animate: isInProgress,
                  mainCharLen,
                });
                const fullCn = fullCnTagged.slice(STORY_TAG_MARKER.length);
                this._text = `${STORY_TAG_MARKER}${sliceByRatio(fullCn, ratio)}`;
                startVisWatcher();
              } else if (cfg.mode === 'float-jp') {
                restoreBaseStyle(this);
                ctx.bilingualOverlay?.showPair(pair, isInProgress, observedMainMsPerChar);
                startVisWatcher();
              } else if (cfg.mode === 'bottom-cn') {
                restoreBaseStyle(this);
                this._text = `${STORY_TAG_MARKER}${sliceByRatio(pair.jp, ratio)}`;
                ctx.bilingualOverlay?.showPair(pair, isInProgress, observedMainMsPerChar);
                startVisWatcher();
              } else {
                restoreBaseStyle(this);
              }
            }
          }

          if (!handledByBilingual && !isStoryTagged) {
            if (baseStateMap.has(this) && this._text.trim().length > 0) {
              restoreBaseStyle(this);
            }
            const translated = matcher.translateStaticText(this._text);
            if (translated !== this._text) {
              this._text = translated;
            }
          }
        }
        return origUpdateText.call(this, respectDirty);
      };
      wrappedCount += 1;
    }

    const [commonMap, typeTextMap, idolNameMap] = await Promise.all([
      ctx.repo.getCommonTextMap(),
      ctx.repo.getTypeTextMap(),
      ctx.repo.getIdolNameMap(),
    ]);
    const mergedCommon = new Map<string, string>(commonMap);
    for (const [k, v] of idolNameMap) {
      if (!mergedCommon.has(k)) mergedCommon.set(k, v);
      const compactK = k.replace(/\s+/g, '');
      const compactV = v.replace(/\s+/g, '');
      if (compactK && !mergedCommon.has(compactK)) mergedCommon.set(compactK, compactV);
      const partsK = k.split(/\s+/);
      const partsV = v.split(/\s+/);
      if (partsK.length === 2 && partsV.length === 2 && partsK[1] && !mergedCommon.has(partsK[1])) {
        mergedCommon.set(partsK[1], partsV[1]);
      }
    }
    matcher.setDictionaries(mergedCommon, typeTextMap);
    dictsLoaded = true;

    // Hot-retranslate any early boot PixiText instances rendered before dictionaries finished loading
    if (origUpdateTextRef && preDictRefs.length > 0) {
      const refs = preDictRefs.splice(0, preDictRefs.length);
      for (const ref of refs) {
        const obj = ref.deref();
        if (!obj || obj.destroyed || typeof obj._text !== 'string' || obj._text.length === 0) continue;
        if (obj._text.startsWith(STORY_TAG_MARKER)) continue;
        const translated = matcher.translateStaticText(obj._text);
        if (translated !== obj._text) {
          obj._text = translated;
          obj.dirty = true;
          try {
            origUpdateTextRef.call(obj, false);
          } catch {
            // Skip detached display objects
          }
        }
      }
    }

    const detail = `wrapped=${wrappedCount}, common=${commonMap.size}, typeText=${typeTextMap.size}`;
    ctx.diag.setHook('text', 'ok', detail);
    return { name: 'text', status: 'ok', detail };
  } catch (err) {
    ctx.diag.recordError('text', err);
    ctx.diag.setHook('text', 'failed', err instanceof Error ? err.message : String(err));
    return { name: 'text', status: 'failed', detail: String(err) };
  }
}
