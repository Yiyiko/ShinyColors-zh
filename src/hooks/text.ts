import {
  type BilingualConfig,
  type BilingualPair,
  computeInBoxLayout,
  estimateTextWidth,
  getTypewriterIntervalMs,
} from '../core/bilingual';
import { PixiTextMatcher, STORY_TAG_MARKER } from '../core/text-matcher';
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
    const matcher = new PixiTextMatcher({ commonMap: mergedCommon, typeTextMap });
    let wrappedCount = 0;

    // Bilingual runtime state for Plan 3 (in-box two-layer PixiJS) and Plan 4 (DOM overlays)
    const baseStateMap = new WeakMap<object, SavedBaseTextState>();
    const auxTextMap = new WeakMap<object, EzgTextProto>();
    const auxObjects = new WeakSet<object>();
    let activeBilingual: { target: EzgTextProto; pair: BilingualPair } | null = null;
    let activeInBoxSession: {
      target: EzgTextProto;
      pairKey: string;
      fullJp: string;
      fullCn: string;
      cnFontSize: number;
      cnLineHeight: number;
      cnOffsetY: number;
      revealedJp: number;
      lastMainLen: number;
    } | null = null;
    let auxTypeTimer: ReturnType<typeof setInterval> | null = null;
    let visWatchTimer: ReturnType<typeof setInterval> | null = null;
    let inBilingualSync = false;

    const stopAuxTypeTimer = (): void => {
      if (auxTypeTimer) {
        clearInterval(auxTypeTimer);
        auxTypeTimer = null;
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
      if (visWatchTimer) {
        clearInterval(visWatchTimer);
        visWatchTimer = null;
      }
    };

    const hideAllBilingualVisuals = (): void => {
      stopAuxTypeTimer();
      activeInBoxSession = null;
      if (activeBilingual) {
        const aux = auxTextMap.get(activeBilingual.target);
        if (aux) aux.visible = false;
      }
      ctx.bilingualOverlay?.hide();
    };

    const startVisWatcher = (): void => {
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
        if (!visible || !hasContent || !cfg || cfg.mode === 'off') {
          hideAllBilingualVisuals();
          if (target.destroyed || !hasContent) {
            activeBilingual = null;
            stopVisWatcher();
          }
          return;
        }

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

    const applyInBoxRender = (
      target: EzgTextProto,
      pair: BilingualPair,
      cfg: BilingualConfig,
      options: { animate?: boolean; forceReset?: boolean; mainCharLen?: number } = {},
    ): string => {
      const pairKey = `${pair.jp}\0${pair.zh}`;
      const base = ensureBaseState(target);

      // Fast path: same sentence already running in-box -> NEVER touch aux.style or restart typewriter (zero flicker!)
      if (
        !options.forceReset &&
        activeInBoxSession &&
        activeInBoxSession.target === target &&
        activeInBoxSession.pairKey === pairKey
      ) {
        const session = activeInBoxSession;
        // Re-assert main style/y only if changed
        if (target.style) {
          if (target.style.fontSize !== session.cnFontSize) target.style.fontSize = session.cnFontSize;
          if (target.style.lineHeight !== session.cnLineHeight) target.style.lineHeight = session.cnLineHeight;
        }
        const desiredY = base.y + session.cnOffsetY;
        if (getObjY(target) !== desiredY) setObjY(target, desiredY);

        // If user clicked skip/fast-forward (main text jumped abruptly by >= 6 chars to full), finish JP cleanly
        const curLen = options.mainCharLen ?? 0;
        const fullCnChars = Array.from(session.fullCn).length;
        if (curLen >= fullCnChars && curLen - session.lastMainLen >= 6 && auxTypeTimer) {
          stopAuxTypeTimer();
          session.revealedJp = Array.from(session.fullJp).length;
          const aux = auxTextMap.get(target);
          if (aux && !aux.destroyed) writeAuxText(aux, session.fullJp);
        }
        session.lastMainLen = Math.max(session.lastMainLen, curLen);
        return `${STORY_TAG_MARKER}${session.fullCn}`;
      }

      stopAuxTypeTimer();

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

      activeInBoxSession = {
        target,
        pairKey,
        fullJp: layout.jpText,
        fullCn: layout.cnText,
        cnFontSize: layout.cnFontSize,
        cnLineHeight: layout.cnLineHeight,
        cnOffsetY: layout.cnOffsetY,
        revealedJp: initialCount,
        lastMainLen: options.mainCharLen ?? 0,
      };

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
        writeAuxText(aux, jpChars.slice(0, initialCount).join(''));
        aux.visible = true;
        aux.alpha = typeof target.alpha === 'number' ? target.alpha : 1;

        if (shouldAnimate) {
          const auxRef = aux;
          auxTypeTimer = setInterval(() => {
            if (
              !activeInBoxSession ||
              activeInBoxSession.target !== target ||
              activeInBoxSession.pairKey !== pairKey ||
              auxRef.destroyed ||
              !isDisplayObjectVisible(target)
            ) {
              stopAuxTypeTimer();
              return;
            }
            activeInBoxSession.revealedJp += 1;
            const nextSlice = jpChars.slice(0, activeInBoxSession.revealedJp).join('');
            writeAuxText(auxRef, nextSlice);
            if (activeInBoxSession.revealedJp >= jpChars.length) {
              stopAuxTypeTimer();
            }
          }, getTypewriterIntervalMs(cfg.typewriterCps));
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
        stopAuxTypeTimer();
        activeInBoxSession = null;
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
        stopAuxTypeTimer();
        activeInBoxSession = null;
        restoreBaseStyle(target);
        setMainTextImmediate(target, `${STORY_TAG_MARKER}${pair.zh}`);
        ctx.bilingualOverlay?.showPair(pair, false);
        startVisWatcher();
      } else if (cfg.mode === 'bottom-cn') {
        stopAuxTypeTimer();
        activeInBoxSession = null;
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
                stopAuxTypeTimer();
                activeInBoxSession = null;
                restoreBaseStyle(this);
                nextText = `${STORY_TAG_MARKER}${pair.zh}`;
              } else if (cfg.mode === 'bottom-cn') {
                stopAuxTypeTimer();
                activeInBoxSession = null;
                restoreBaseStyle(this);
                nextText = `${STORY_TAG_MARKER}${pair.jp}`;
              } else {
                stopAuxTypeTimer();
                activeInBoxSession = null;
                restoreBaseStyle(this);
                ctx.bilingualOverlay?.hide();
              }
              if (cfg.mode !== 'off') startVisWatcher();
            } else {
              stopAuxTypeTimer();
              activeInBoxSession = null;
              restoreBaseStyle(this);
              if (activeBilingual?.target === this) {
                activeBilingual = null;
                ctx.bilingualOverlay?.hide();
                stopVisWatcher();
              } else if (cfg.mode === 'off') {
                ctx.bilingualOverlay?.hide();
              }
            }
          }

          const result = origTypeText.call(this, nextText, ...rest);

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
              ctx.bilingualOverlay?.showPair(activePairForType, isAsyncTypewriter);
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
      proto.updateText = function (this: EzgTextProto, respectDirty?: boolean) {
        if (!inBilingualSync && !auxObjects.has(this) && typeof this._text === 'string' && this._text.length > 0) {
          const isStoryTagged = this._text.startsWith(STORY_TAG_MARKER);
          const bilingual = ctx.bilingual;
          let handledByBilingual = false;

          if (bilingual && bilingual.size() > 0) {
            const shouldCheckBilingual =
              isStoryTagged || (bilingual.getMode() !== 'off' && this._text.length >= 4);
            const hit = shouldCheckBilingual ? bilingual.lookupWithPrefix(this._text) : null;
            if (hit && !isLogBurst(this, hit.pair.zh)) {
              handledByBilingual = true;
              const { pair, ratio } = hit;
              const cfg = bilingual.getConfig();
              activeBilingual = { target: this, pair };
              const cleanNow = isStoryTagged ? this._text.slice(STORY_TAG_MARKER.length) : this._text;
              const mainCharLen = Array.from(cleanNow).length;
              const isInProgress = ratio < 0.995;

              if (cfg.mode === 'in-box') {
                ctx.bilingualOverlay?.hide();
                const fullCnTagged = applyInBoxRender(this, pair, cfg, {
                  animate: isInProgress,
                  mainCharLen,
                });
                const fullCn = fullCnTagged.slice(STORY_TAG_MARKER.length);
                this._text = `${isStoryTagged ? STORY_TAG_MARKER : ''}${sliceByRatio(fullCn, ratio)}`;
                startVisWatcher();
              } else if (cfg.mode === 'float-jp') {
                stopAuxTypeTimer();
                activeInBoxSession = null;
                restoreBaseStyle(this);
                ctx.bilingualOverlay?.showPair(pair, isInProgress);
                startVisWatcher();
              } else if (cfg.mode === 'bottom-cn') {
                stopAuxTypeTimer();
                activeInBoxSession = null;
                restoreBaseStyle(this);
                this._text = `${isStoryTagged ? STORY_TAG_MARKER : ''}${sliceByRatio(pair.jp, ratio)}`;
                ctx.bilingualOverlay?.showPair(pair, isInProgress);
                startVisWatcher();
              } else {
                stopAuxTypeTimer();
                activeInBoxSession = null;
                restoreBaseStyle(this);
              }
            }
          }

          if (!handledByBilingual && !isStoryTagged) {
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

    const detail = `wrapped=${wrappedCount}, common=${commonMap.size}, typeText=${typeTextMap.size}`;
    ctx.diag.setHook('text', 'ok', detail);
    return { name: 'text', status: 'ok', detail };
  } catch (err) {
    ctx.diag.recordError('text', err);
    ctx.diag.setHook('text', 'failed', err instanceof Error ? err.message : String(err));
    return { name: 'text', status: 'failed', detail: String(err) };
  }
}
