import {
  type BilingualConfig,
  type BilingualPair,
  type BilingualStore,
  computeScaledTypewriterIntervalMs,
  getTypewriterIntervalMs,
} from '../core/bilingual';

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function findPrimaryGameCanvas(): HTMLCanvasElement | null {
  if (typeof document === 'undefined') return null;
  const canvases = Array.from(document.querySelectorAll('canvas'));
  let best: HTMLCanvasElement | null = null;
  let bestArea = 0;
  for (const c of canvases) {
    const rect = c.getBoundingClientRect();
    const area = rect.width * rect.height;
    if (area > bestArea && rect.width >= 200 && rect.height >= 150) {
      best = c;
      bestArea = area;
    }
  }
  return best;
}

function formatProgressiveHtml(fullText: string, revealedCount: number): string {
  const chars = Array.from(fullText);
  if (revealedCount >= chars.length) {
    return escapeHtml(fullText).replace(/\n/g, '<br/>');
  }
  const count = Math.max(0, Math.min(chars.length, revealedCount));
  const revealed = escapeHtml(chars.slice(0, count).join('')).replace(/\n/g, '<br/>');
  const hidden = escapeHtml(chars.slice(count).join('')).replace(/\n/g, '<br/>');
  return hidden ? `${revealed}<span style="visibility:hidden">${hidden}</span>` : revealed;
}

/**
 * Independent Shadow DOM subtitle layer powering:
 * - Plan 4A (`float-jp`): docked frosted-glass Japanese bar above the white dialog box (selectable & copyable)
 * - Plan 4B (`bottom-cn`): cinema-style centered outlined Chinese subtitle bar docked at canvas bottom
 */
export class BilingualOverlay {
  private host: HTMLDivElement | null = null;
  private shadow: ShadowRoot | null = null;
  private barEl: HTMLDivElement | null = null;
  private textEl: HTMLDivElement | null = null;
  private renderedMode: string | null = null;
  private currentPair: BilingualPair | null = null;
  private revealedCount = Number.MAX_SAFE_INTEGER;
  private typeTimer: ReturnType<typeof setInterval> | null = null;
  private dismissedForCurrent = false;
  private visible = false;
  private unsubscribe: (() => void) | null = null;
  private resizeHandler: (() => void) | null = null;
  private copyResetTimer: ReturnType<typeof setTimeout> | null = null;

  constructor(private readonly store: BilingualStore) {
    this.unsubscribe = this.store.subscribe(() => {
      this.dismissedForCurrent = false;
      this.renderedMode = null;
      this.stopTypeTimer();
      this.revealedCount = Number.MAX_SAFE_INTEGER;
      this.render();
    });
  }

  private stopTypeTimer(): void {
    if (this.typeTimer) {
      clearInterval(this.typeTimer);
      this.typeTimer = null;
    }
  }

  /**
   * Displays a bilingual pair in the DOM overlay.
   * When `animate` is true on a new pair, starts an independent smooth one-way typewriter
   * from character 1 (never re-triggering or flickering on subsequent frames of the same pair).
   */
  showPair(pair: BilingualPair, animate = false, mainMsPerChar?: number): void {
    const cfg = this.store.getConfig();
    const same =
      this.currentPair &&
      this.currentPair.jp === pair.jp &&
      this.currentPair.zh === pair.zh;

    if (same && this.visible && this.renderedMode === cfg.mode) {
      // Same sentence still active: do not reset or flicker; let independent timer finish smoothly
      return;
    }

    this.stopTypeTimer();
    this.currentPair = pair;
    this.dismissedForCurrent = false;
    this.visible = true;

    const mainText = cfg.mode === 'float-jp' ? pair.zh : pair.jp;
    const fullText = cfg.mode === 'float-jp' ? pair.jp : pair.zh;
    const totalChars = Array.from(fullText).length;

    if (animate && totalChars > 1 && typeof setInterval !== 'undefined') {
      const intervalMs = cfg.syncDurationToMain
        ? computeScaledTypewriterIntervalMs({
            mainText,
            secondaryText: fullText,
            mainMsPerChar,
            fallbackCps: cfg.typewriterCps,
          })
        : getTypewriterIntervalMs(cfg.typewriterCps);
      this.revealedCount = 1;
      this.render();
      this.typeTimer = setInterval(() => {
        if (!this.visible || this.dismissedForCurrent || !this.currentPair) {
          this.stopTypeTimer();
          return;
        }
        this.revealedCount += 1;
        if (this.textEl) {
          this.textEl.innerHTML = formatProgressiveHtml(fullText, this.revealedCount);
        }
        if (this.revealedCount >= totalChars) {
          this.stopTypeTimer();
        }
      }, intervalMs);
    } else {
      this.revealedCount = Number.MAX_SAFE_INTEGER;
      this.render();
    }
  }

  finishTyping(): void {
    this.stopTypeTimer();
    if (!this.currentPair) return;
    this.revealedCount = Number.MAX_SAFE_INTEGER;
    const cfg = this.store.getConfig();
    const fullText = cfg.mode === 'float-jp' ? this.currentPair.jp : this.currentPair.zh;
    if (this.textEl) {
      this.textEl.innerHTML = formatProgressiveHtml(fullText, this.revealedCount);
    }
  }

  hide(): void {
    this.stopTypeTimer();
    this.visible = false;
    if (this.host) {
      this.host.style.display = 'none';
    }
  }

  isVisible(): boolean {
    return this.visible && !this.dismissedForCurrent && this.host?.style.display === 'block';
  }

  syncPosition(): void {
    if (!this.visible || this.dismissedForCurrent) return;
    const cfg = this.store.getConfig();
    if (cfg.mode !== 'float-jp' && cfg.mode !== 'bottom-cn') return;
    this.applyPosition(cfg);
  }

  destroy(): void {
    this.stopTypeTimer();
    this.unsubscribe?.();
    this.unsubscribe = null;
    if (this.resizeHandler && typeof window !== 'undefined') {
      window.removeEventListener('resize', this.resizeHandler);
      window.removeEventListener('scroll', this.resizeHandler, true);
      window.visualViewport?.removeEventListener('resize', this.resizeHandler);
      window.visualViewport?.removeEventListener('scroll', this.resizeHandler);
      this.resizeHandler = null;
    }
    if (this.copyResetTimer) {
      clearTimeout(this.copyResetTimer);
      this.copyResetTimer = null;
    }
    this.host?.remove();
    this.host = null;
    this.shadow = null;
    this.barEl = null;
  }

  private ensureMounted(): boolean {
    if (typeof document === 'undefined') return false;
    if (this.host && this.shadow) return true;

    const host = document.createElement('div');
    host.id = 'sczh-bilingual-overlay-host';
    host.style.position = 'fixed';
    host.style.inset = '0';
    host.style.pointerEvents = 'none';
    host.style.zIndex = '2147483640';
    host.style.display = 'none';

    const shadow = host.attachShadow({ mode: 'open' });
    (document.body ?? document.documentElement).appendChild(host);
    this.host = host;
    this.shadow = shadow;

    if (typeof window !== 'undefined' && !this.resizeHandler) {
      this.resizeHandler = () => this.syncPosition();
      window.addEventListener('resize', this.resizeHandler, { passive: true });
      window.addEventListener('scroll', this.resizeHandler, { passive: true, capture: true });
      window.visualViewport?.addEventListener('resize', this.resizeHandler, { passive: true });
      window.visualViewport?.addEventListener('scroll', this.resizeHandler, { passive: true });
    }
    return true;
  }

  private render(): void {
    const cfg = this.store.getConfig();
    if (
      !this.visible ||
      this.dismissedForCurrent ||
      !this.currentPair ||
      (cfg.mode !== 'float-jp' && cfg.mode !== 'bottom-cn')
    ) {
      if (this.host) this.host.style.display = 'none';
      return;
    }

    if (!this.ensureMounted() || !this.shadow || !this.host) return;

    const bgAlpha = cfg.overlayOpacity.toFixed(2);
    const pair = this.currentPair;

    if (cfg.mode === 'float-jp') {
      const jpHtml = formatProgressiveHtml(pair.jp, this.revealedCount);
      this.shadow.innerHTML = `
        <style>
          .wrap {
            position: fixed;
            box-sizing: border-box;
            pointer-events: auto;
            display: flex;
            align-items: center;
            gap: 10px;
            padding: 7px 12px;
            border-radius: 10px;
            background: rgba(15, 23, 42, ${bgAlpha});
            backdrop-filter: blur(8px);
            -webkit-backdrop-filter: blur(8px);
            border: 1px solid rgba(255, 255, 255, 0.22);
            box-shadow: 0 6px 20px rgba(0, 0, 0, 0.35);
            color: #f1f5f9;
            font-family: "Yu Gothic", "Meiryo", "Hiragino Sans", system-ui, sans-serif;
            transition: opacity 0.14s ease;
          }
          .badge {
            flex: 0 0 auto;
            background: #38bdf8;
            color: #0f172a;
            font-weight: 800;
            font-size: 11px;
            line-height: 1;
            padding: 4px 6px;
            border-radius: 5px;
            letter-spacing: 0.4px;
            user-select: none;
          }
          .text {
            flex: 1 1 auto;
            font-size: ${cfg.floatJpFontSize}px;
            line-height: 1.38;
            color: #f8fafc;
            user-select: text;
            cursor: text;
            word-break: break-word;
            text-shadow: 0 1px 2px rgba(0, 0, 0, 0.55);
          }
          .actions {
            flex: 0 0 auto;
            display: flex;
            align-items: center;
            gap: 5px;
            user-select: none;
          }
          .btn {
            background: rgba(51, 65, 85, 0.85);
            color: #f1f5f9;
            border: 1px solid rgba(148, 163, 184, 0.45);
            border-radius: 6px;
            padding: 3px 8px;
            font-size: 11px;
            cursor: pointer;
            line-height: 1.3;
          }
          .btn:hover { background: rgba(71, 85, 105, 0.95); }
          .btn-x {
            background: transparent;
            border-color: transparent;
            color: #94a3b8;
            padding: 2px 5px;
            font-size: 14px;
          }
          .btn-x:hover { color: #f8fafc; background: rgba(255, 255, 255, 0.1); }
          @media (max-height: 500px), (max-width: 640px) {
            .wrap {
              padding: 5px 8px;
              gap: 6px;
              border-radius: 8px;
              max-height: 28dvh;
              overflow-y: auto;
            }
            .badge { font-size: 9.5px; padding: 3px 5px; }
            .text { font-size: min(${cfg.floatJpFontSize}px, 3.6vw, 4.4dvh); line-height: 1.32; }
            .btn { padding: 2px 6px; font-size: 10px; }
            .btn-x { font-size: 13px; padding: 1px 4px; }
          }
        </style>
        <div class="wrap" id="sczh-bar">
          <span class="badge">JP</span>
          <div class="text" id="sczh-text" lang="ja">${jpHtml}</div>
          <div class="actions">
            ${cfg.showCopyButton ? '<button class="btn" id="sczh-copy" type="button" title="复制日文原文">复制</button>' : ''}
            <button class="btn btn-x" id="sczh-dismiss" type="button" title="暂时隐藏本句">×</button>
          </div>
        </div>
      `;

      this.shadow.getElementById('sczh-copy')?.addEventListener('click', (e) => {
        e.stopPropagation();
        const btn = e.currentTarget as HTMLButtonElement;
        void navigator.clipboard?.writeText(pair.jp);
        btn.textContent = '已复制';
        if (this.copyResetTimer) clearTimeout(this.copyResetTimer);
        this.copyResetTimer = setTimeout(() => {
          btn.textContent = '复制';
        }, 1200);
      });
    } else {
      const cnHtml = formatProgressiveHtml(pair.zh, this.revealedCount);
      this.shadow.innerHTML = `
        <style>
          .wrap {
            position: fixed;
            box-sizing: border-box;
            pointer-events: auto;
            display: flex;
            align-items: center;
            justify-content: center;
            padding: 9px 36px 10px;
            background: rgba(12, 16, 26, ${bgAlpha});
            backdrop-filter: blur(6px);
            -webkit-backdrop-filter: blur(6px);
            border-top: 2px solid rgba(56, 189, 248, 0.55);
            box-shadow: 0 8px 24px rgba(0, 0, 0, 0.42);
            text-align: center;
            font-family: "HummingStd-E", "UDKakugo_SmallPr6-B", "Microsoft YaHei", system-ui, sans-serif;
          }
          .wrap.floating-inside {
            border-radius: 10px;
            border: 1px solid rgba(56, 189, 248, 0.35);
          }
          .text {
            font-size: ${cfg.bottomCnFontSize}px;
            line-height: 1.36;
            font-weight: 600;
            color: #ffffff;
            user-select: text;
            word-break: break-word;
            text-shadow:
              0 1px 3px rgba(0, 0, 0, 0.95),
              1px 0 2px rgba(0, 0, 0, 0.95),
              -1px 0 2px rgba(0, 0, 0, 0.95),
              0 -1px 2px rgba(0, 0, 0, 0.95),
              0 2px 6px rgba(0, 0, 0, 0.8);
          }
          .btn-x {
            position: absolute;
            right: 8px;
            top: 6px;
            background: transparent;
            border: none;
            color: rgba(148, 163, 184, 0.7);
            font-size: 14px;
            cursor: pointer;
            padding: 2px 6px;
            border-radius: 4px;
          }
          .btn-x:hover { color: #f8fafc; background: rgba(255, 255, 255, 0.12); }
          @media (max-height: 500px), (max-width: 640px) {
            .wrap {
              padding: 6px 28px 7px;
              max-height: 28dvh;
              overflow-y: auto;
            }
            .text { font-size: min(${cfg.bottomCnFontSize}px, 4.6vw, 5.8dvh); line-height: 1.3; }
            .btn-x { right: 5px; top: 4px; font-size: 13px; padding: 2px 4px; }
          }
        </style>
        <div class="wrap" id="sczh-bar">
          <div class="text" id="sczh-text" lang="zh-CN">${cnHtml}</div>
          <button class="btn-x" id="sczh-dismiss" type="button" title="暂时隐藏本句">×</button>
        </div>
      `;
    }

    this.barEl = this.shadow.getElementById('sczh-bar') as HTMLDivElement | null;
    this.textEl = this.shadow.getElementById('sczh-text') as HTMLDivElement | null;
    this.renderedMode = cfg.mode;
    this.shadow.getElementById('sczh-dismiss')?.addEventListener('click', (e) => {
      e.stopPropagation();
      this.dismissedForCurrent = true;
      if (this.host) this.host.style.display = 'none';
    });

    this.host.style.display = 'block';
    this.applyPosition(cfg);
  }

  private applyPosition(cfg: BilingualConfig): void {
    if (!this.barEl || typeof window === 'undefined') return;
    const canvas = findPrimaryGameCanvas();
    const vv = window.visualViewport;
    const vw = Math.round(vv?.width || window.innerWidth);
    const vh = Math.round(vv?.height || window.innerHeight);

    if (cfg.mode === 'float-jp') {
      if (canvas) {
        const rect = canvas.getBoundingClientRect();
        const left = Math.max(8, Math.round(rect.left + rect.width * 0.072));
        const width = Math.min(vw - left - 8, Math.round(rect.width * 0.89));
        // Anchor bottom edge of JP bar cleanly right above the white dialog nameplate (~26.5% from canvas bottom)
        const bottomFromViewport = Math.max(12, Math.round(vh - rect.bottom + rect.height * 0.265));
        this.barEl.style.transform = '';
        this.barEl.style.left = `max(${left}px, calc(8px + env(safe-area-inset-left, 0px)))`;
        this.barEl.style.width = `min(${Math.max(220, width)}px, calc(100vw - 16px - env(safe-area-inset-left, 0px) - env(safe-area-inset-right, 0px)))`;
        this.barEl.style.bottom = `max(${bottomFromViewport}px, calc(12px + env(safe-area-inset-bottom, 0px)))`;
        this.barEl.style.top = 'auto';
      } else {
        this.barEl.style.left = '50%';
        this.barEl.style.transform = 'translateX(-50%)';
        this.barEl.style.width =
          'min(860px, calc(90vw - env(safe-area-inset-left, 0px) - env(safe-area-inset-right, 0px)))';
        this.barEl.style.bottom = 'max(26dvh, calc(16px + env(safe-area-inset-bottom, 0px)))';
        this.barEl.style.top = 'auto';
      }
      return;
    }

    // bottom-cn mode
    if (canvas) {
      const rect = canvas.getBoundingClientRect();
      const spaceBelow = vh - rect.bottom;
      const useOutside = cfg.bottomOutsideCanvas && spaceBelow >= 56;
      this.barEl.classList.toggle('floating-inside', !useOutside);
      this.barEl.style.transform = '';

      if (useOutside) {
        this.barEl.style.left = `max(${Math.max(0, Math.round(rect.left))}px, env(safe-area-inset-left, 0px))`;
        this.barEl.style.width = `min(${Math.min(vw, Math.round(rect.width))}px, calc(100vw - env(safe-area-inset-left, 0px) - env(safe-area-inset-right, 0px)))`;
        this.barEl.style.top = `${Math.round(rect.bottom)}px`;
        this.barEl.style.bottom = 'auto';
      } else {
        const left = Math.max(8, Math.round(rect.left + rect.width * 0.04));
        const width = Math.min(vw - left - 8, Math.round(rect.width * 0.92));
        const bottomFromViewport = Math.max(8, Math.round(vh - rect.bottom + 8));
        this.barEl.style.left = `max(${left}px, calc(8px + env(safe-area-inset-left, 0px)))`;
        this.barEl.style.width = `min(${Math.max(220, width)}px, calc(100vw - 16px - env(safe-area-inset-left, 0px) - env(safe-area-inset-right, 0px)))`;
        this.barEl.style.bottom = `max(${bottomFromViewport}px, calc(8px + env(safe-area-inset-bottom, 0px)))`;
        this.barEl.style.top = 'auto';
      }
    } else {
      this.barEl.classList.add('floating-inside');
      this.barEl.style.left = '50%';
      this.barEl.style.transform = 'translateX(-50%)';
      this.barEl.style.width =
        'min(920px, calc(94vw - env(safe-area-inset-left, 0px) - env(safe-area-inset-right, 0px)))';
      this.barEl.style.bottom = 'max(12px, calc(8px + env(safe-area-inset-bottom, 0px)))';
      this.barEl.style.top = 'auto';
    }
  }
}
