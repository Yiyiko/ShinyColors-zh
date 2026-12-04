import { APP_NAME } from '../meta';
import { showToast } from './toast';

export const FLOATING_ENTRY_VISIBLE_KEY = 'sczh:floatingEntryVisible';
export const FLOATING_ENTRY_POS_KEY = 'sczh:floatingEntryPos';

export type FloatingEdge = 'left' | 'right';

export interface FloatingPosition {
  side: FloatingEdge;
  /** Vertical ratio in [0.06, 0.88] of viewport height */
  topRatio: number;
}

export interface FloatingDeviceEnv {
  userAgent?: string;
  maxTouchPoints?: number;
  coarsePointer?: boolean;
  hasGmMenu?: boolean;
}

export interface FloatingEntryOptions {
  getBilingualModeLabel: () => string;
  getMtSummaryLabel: () => string;
  isBgmBackgroundEnabled: () => boolean;
  onOpenBilingual: () => void;
  onOpenMt: () => void;
  onOpenDiagnostics: () => void;
  onToggleBgmBackground: () => boolean;
  storage?: Pick<Storage, 'getItem' | 'setItem'>;
  initialVisible?: boolean;
  deviceEnv?: FloatingDeviceEnv;
}

const DEFAULT_POSITION: FloatingPosition = { side: 'right', topRatio: 0.34 };
const DRAG_THRESHOLD_PX = 6;
const PILL_HEIGHT = 42;

/**
 * Mobile / touch devices and browsers lacking GM_registerMenuCommand (e.g. X Browser even in Desktop UA)
 * default to showing the floating entry; standard PC desktops with GM menus default to hidden.
 */
export function detectDefaultFloatingEntryVisible(env?: FloatingDeviceEnv): boolean {
  const hasGmMenu =
    env && typeof env.hasGmMenu === 'boolean'
      ? env.hasGmMenu
      : typeof GM_registerMenuCommand === 'function';
  if (!hasGmMenu) return true;

  const coarsePointer =
    env && typeof env.coarsePointer === 'boolean'
      ? env.coarsePointer
      : typeof window !== 'undefined' &&
        typeof window.matchMedia === 'function' &&
        window.matchMedia('(pointer: coarse)').matches;
  if (coarsePointer) return true;

  const maxTouchPoints =
    env && typeof env.maxTouchPoints === 'number'
      ? env.maxTouchPoints
      : typeof navigator !== 'undefined' && typeof navigator.maxTouchPoints === 'number'
        ? navigator.maxTouchPoints
        : 0;
  if (maxTouchPoints > 0) return true;

  const ua =
    env && typeof env.userAgent === 'string'
      ? env.userAgent
      : typeof navigator !== 'undefined'
        ? navigator.userAgent
        : '';
  return /Android|iPhone|iPad|iPod|Mobile|XBrowser|Kiwi/i.test(ua);
}

export function clampTopRatio(ratio: number): number {
  if (typeof ratio !== 'number' || !Number.isFinite(ratio)) return DEFAULT_POSITION.topRatio;
  return Math.min(0.88, Math.max(0.06, ratio));
}

export function snapFloatingPosition(options: {
  centerX: number;
  top: number;
  viewportWidth: number;
  viewportHeight: number;
  pillHeight?: number;
  safeTop?: number;
  safeBottom?: number;
}): FloatingPosition {
  const vw = Math.max(1, options.viewportWidth);
  const vh = Math.max(1, options.viewportHeight);
  const pillH = options.pillHeight ?? PILL_HEIGHT;
  const safeTop = options.safeTop ?? 10;
  const safeBottom = options.safeBottom ?? 10;
  const clampedTop = Math.min(Math.max(safeTop, options.top), Math.max(safeTop, vh - safeBottom - pillH));
  return {
    side: options.centerX < vw / 2 ? 'left' : 'right',
    topRatio: clampTopRatio(clampedTop / vh),
  };
}

export function computeDockedTopPx(
  topRatio: number,
  viewportHeight: number,
  pillHeight = PILL_HEIGHT,
  safeTop = 10,
  safeBottom = 10,
): number {
  const vh = Math.max(pillHeight + safeTop + safeBottom, viewportHeight);
  const raw = Math.round(clampTopRatio(topRatio) * vh);
  return Math.min(Math.max(safeTop, raw), Math.max(safeTop, vh - safeBottom - pillHeight));
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

/**
 * Draggable, auto-edge-docking translucent floating entry with quick-action popover.
 * Makes all settings one-tap accessible on mobile browsers without GM menus (e.g. X Browser),
 * while remaining hidden by default on PC desktops (toggleable anytime via menu or diagnostics panel).
 */
export class FloatingEntry {
  private readonly storage: Pick<Storage, 'getItem' | 'setItem'> | null;
  private host: HTMLDivElement | null = null;
  private shadow: ShadowRoot | null = null;
  private visible: boolean;
  private menuOpen = false;
  private position: FloatingPosition;
  private listeners = new Set<(visible: boolean) => void>();
  private resizeHandler: (() => void) | null = null;
  private keydownHandler: ((ev: KeyboardEvent) => void) | null = null;
  private outsidePointerHandler: ((ev: Event) => void) | null = null;
  private domReadyHandler: (() => void) | null = null;

  constructor(private readonly options: FloatingEntryOptions) {
    this.storage =
      options.storage ?? (typeof localStorage !== 'undefined' ? localStorage : null);
    this.visible =
      typeof options.initialVisible === 'boolean'
        ? options.initialVisible
        : this.readPersistedVisible(options.deviceEnv);
    this.position = this.readPersistedPosition();
  }

  private readPersistedVisible(deviceEnv?: FloatingDeviceEnv): boolean {
    try {
      const saved = this.storage?.getItem(FLOATING_ENTRY_VISIBLE_KEY);
      if (saved === 'on') return true;
      if (saved === 'off') return false;
    } catch {
      // Fall through to smart default
    }
    return detectDefaultFloatingEntryVisible(deviceEnv);
  }

  private persistVisible(next: boolean): void {
    try {
      this.storage?.setItem(FLOATING_ENTRY_VISIBLE_KEY, next ? 'on' : 'off');
    } catch {
      // Ignore storage errors
    }
  }

  private readPersistedPosition(): FloatingPosition {
    try {
      const raw = this.storage?.getItem(FLOATING_ENTRY_POS_KEY);
      if (!raw) return { ...DEFAULT_POSITION };
      const parsed = JSON.parse(raw) as Partial<FloatingPosition>;
      const side: FloatingEdge = parsed.side === 'left' ? 'left' : 'right';
      return { side, topRatio: clampTopRatio(parsed.topRatio ?? DEFAULT_POSITION.topRatio) };
    } catch {
      return { ...DEFAULT_POSITION };
    }
  }

  private persistPosition(pos: FloatingPosition): void {
    try {
      this.storage?.setItem(FLOATING_ENTRY_POS_KEY, JSON.stringify(pos));
    } catch {
      // Ignore storage errors
    }
  }

  isVisible(): boolean {
    return this.visible;
  }

  getPosition(): FloatingPosition {
    return { ...this.position };
  }

  setVisible(next: boolean, persist = true): boolean {
    const normalized = Boolean(next);
    this.visible = normalized;
    if (!normalized) this.menuOpen = false;
    if (persist) this.persistVisible(normalized);
    if (normalized) {
      this.mount();
      if (this.host) this.host.style.display = 'block';
      this.render();
    } else if (this.host) {
      this.host.style.display = 'none';
    }
    this.emit();
    return this.visible;
  }

  toggleVisible(): boolean {
    return this.setVisible(!this.visible, true);
  }

  closeMenu(): void {
    if (!this.menuOpen) return;
    this.menuOpen = false;
    this.render();
  }

  refresh(): void {
    if (!this.visible || !this.shadow) return;
    this.render();
  }

  subscribe(listener: (visible: boolean) => void): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  private emit(): void {
    for (const fn of this.listeners) {
      try {
        fn(this.visible);
      } catch {
        // Ignore subscriber errors
      }
    }
  }

  mount(): void {
    if (typeof document === 'undefined') return;
    if (this.host) {
      this.host.style.display = this.visible ? 'block' : 'none';
      if (this.visible) this.render();
      return;
    }

    const doMount = () => {
      if (this.host) return;
      const parent = document.body ?? document.documentElement;
      if (!parent) return;

      const host = document.createElement('div');
      host.id = 'sczh-floating-entry-host';
      host.style.position = 'fixed';
      host.style.inset = '0';
      host.style.pointerEvents = 'none';
      host.style.zIndex = '2147483645';
      host.style.display = this.visible ? 'block' : 'none';

      const shadow = host.attachShadow({ mode: 'open' });
      parent.appendChild(host);
      this.host = host;
      this.shadow = shadow;

      if (typeof window !== 'undefined' && !this.resizeHandler) {
        this.resizeHandler = () => {
          if (this.visible && this.shadow) this.render();
        };
        window.addEventListener('resize', this.resizeHandler, { passive: true });
        window.visualViewport?.addEventListener('resize', this.resizeHandler, { passive: true });
      }
      if (typeof window !== 'undefined' && !this.keydownHandler) {
        this.keydownHandler = (ev: KeyboardEvent) => {
          if (ev.key === 'Escape' && this.menuOpen) {
            this.closeMenu();
          }
        };
        window.addEventListener('keydown', this.keydownHandler);
      }
      if (typeof document !== 'undefined' && !this.outsidePointerHandler) {
        this.outsidePointerHandler = (ev: Event) => {
          if (!this.menuOpen || !this.host) return;
          const path = typeof ev.composedPath === 'function' ? ev.composedPath() : [];
          if (!path.includes(this.host)) {
            this.closeMenu();
          }
        };
        document.addEventListener('pointerdown', this.outsidePointerHandler, true);
      }

      if (this.visible) this.render();
    };

    if (document.body) {
      doMount();
    } else if (document.readyState === 'loading') {
      this.domReadyHandler = () => {
        doMount();
      };
      document.addEventListener('DOMContentLoaded', this.domReadyHandler, { once: true });
    } else {
      doMount();
    }
  }

  destroy(): void {
    if (this.domReadyHandler && typeof document !== 'undefined') {
      document.removeEventListener('DOMContentLoaded', this.domReadyHandler);
      this.domReadyHandler = null;
    }
    if (this.resizeHandler && typeof window !== 'undefined') {
      window.removeEventListener('resize', this.resizeHandler);
      window.visualViewport?.removeEventListener('resize', this.resizeHandler);
      this.resizeHandler = null;
    }
    if (this.keydownHandler && typeof window !== 'undefined') {
      window.removeEventListener('keydown', this.keydownHandler);
      this.keydownHandler = null;
    }
    if (this.outsidePointerHandler && typeof document !== 'undefined') {
      document.removeEventListener('pointerdown', this.outsidePointerHandler, true);
      this.outsidePointerHandler = null;
    }
    this.host?.remove();
    this.host = null;
    this.shadow = null;
  }

  private getViewportSize(): { vw: number; vh: number } {
    if (typeof window === 'undefined') return { vw: 800, vh: 450 };
    const vv = window.visualViewport;
    return {
      vw: Math.round(vv?.width || window.innerWidth || 800),
      vh: Math.round(vv?.height || window.innerHeight || 450),
    };
  }

  private render(): void {
    if (!this.shadow) return;
    const { vh } = this.getViewportSize();
    const topPx = computeDockedTopPx(this.position.topRatio, vh, PILL_HEIGHT, 12, 16);
    const isLeft = this.position.side === 'left';
    const bgmOn = this.options.isBgmBackgroundEnabled();
    const biLabel = escapeHtml(this.options.getBilingualModeLabel());
    const mtLabel = escapeHtml(this.options.getMtSummaryLabel());
    const popTopPx = Math.min(Math.max(10, topPx - 48), Math.max(10, vh - 236));

    this.shadow.innerHTML = `
      <style>
        .pill {
          position: fixed;
          top: ${topPx}px;
          ${isLeft ? 'left: env(safe-area-inset-left, 0px);' : 'right: env(safe-area-inset-right, 0px);'}
          pointer-events: auto;
          touch-action: none;
          user-select: none;
          -webkit-user-select: none;
          width: 34px;
          height: ${PILL_HEIGHT}px;
          border-radius: ${isLeft ? '0 12px 12px 0' : '12px 0 0 12px'};
          background: rgba(15, 23, 42, ${this.menuOpen ? '0.94' : '0.62'});
          border: 1px solid rgba(56, 189, 248, ${this.menuOpen ? '0.85' : '0.48'});
          ${isLeft ? 'border-left: none;' : 'border-right: none;'}
          color: #38bdf8;
          display: flex;
          flex-direction: column;
          align-items: center;
          justify-content: center;
          gap: 2px;
          cursor: grab;
          box-shadow: 0 4px 16px rgba(0, 0, 0, 0.4);
          backdrop-filter: blur(6px);
          -webkit-backdrop-filter: blur(6px);
          font: 800 12px/1 system-ui, -apple-system, sans-serif;
          transition: opacity 0.16s ease, background 0.16s ease;
          opacity: ${this.menuOpen ? '1' : '0.68'};
        }
        .pill:hover, .pill.dragging { opacity: 1; background: rgba(15, 23, 42, 0.94); }
        .pill.dragging { cursor: grabbing; border-radius: 12px; border: 1px solid rgba(56, 189, 248, 0.85); }
        .dot {
          width: 5px;
          height: 5px;
          border-radius: 50%;
          background: ${bgmOn ? '#34d399' : 'rgba(148, 163, 184, 0.45)'};
        }
        .popover {
          position: fixed;
          top: ${popTopPx}px;
          ${
            isLeft
              ? 'left: calc(42px + env(safe-area-inset-left, 0px));'
              : 'right: calc(42px + env(safe-area-inset-right, 0px));'
          }
          pointer-events: auto;
          width: 196px;
          max-width: calc(100vw - 56px - env(safe-area-inset-left, 0px) - env(safe-area-inset-right, 0px));
          max-height: calc(100dvh - 20px - env(safe-area-inset-top, 0px) - env(safe-area-inset-bottom, 0px));
          overflow-y: auto;
          background: rgba(15, 23, 42, 0.96);
          border: 1px solid rgba(56, 189, 248, 0.48);
          border-radius: 11px;
          padding: 7px;
          box-shadow: 0 14px 34px rgba(0, 0, 0, 0.58);
          color: #e2e8f0;
          font: 12px/1.4 system-ui, -apple-system, sans-serif;
          display: ${this.menuOpen ? 'block' : 'none'};
        }
        .pop-hdr {
          font-size: 10.5px;
          font-weight: 700;
          color: #38bdf8;
          padding: 2px 7px 6px;
          border-bottom: 1px solid rgba(71, 85, 105, 0.4);
          margin-bottom: 4px;
        }
        .item {
          width: 100%;
          border: none;
          background: transparent;
          color: #e2e8f0;
          border-radius: 7px;
          padding: 7px 8px;
          display: flex;
          justify-content: space-between;
          align-items: center;
          gap: 8px;
          cursor: pointer;
          font: 12px/1.3 system-ui, -apple-system, sans-serif;
          text-align: left;
        }
        .item:hover { background: rgba(51, 65, 85, 0.72); }
        .item.active { background: rgba(16, 185, 129, 0.16); color: #a7f3d0; }
        .item.muted { color: #94a3b8; font-size: 11px; }
        .badge {
          font-size: 10px;
          padding: 1px 6px;
          border-radius: 99px;
          background: rgba(56, 189, 248, 0.16);
          color: #7dd3fc;
          white-space: nowrap;
        }
        .item.active .badge { background: rgba(16, 185, 129, 0.24); color: #6ee7b7; }
        .sep { height: 1px; background: rgba(71, 85, 105, 0.36); margin: 4px 0; }
      </style>
      <button type="button" class="pill" id="sczh-fab-pill" aria-label="${APP_NAME} 快捷入口" title="${APP_NAME} 快捷菜单（可拖动贴边）">
        <span>中</span>
        <span class="dot" aria-hidden="true"></span>
      </button>
      <div class="popover" id="sczh-fab-pop" role="menu">
        <div class="pop-hdr">${APP_NAME} 快捷菜单</div>
        <button type="button" class="item" id="fab-bilingual">
          <span>双语字幕设置</span>
          <span class="badge">${biLabel}</span>
        </button>
        <button type="button" class="item" id="fab-mt">
          <span>实时机翻设置</span>
          <span class="badge">${mtLabel}</span>
        </button>
        <button type="button" class="item" id="fab-diag">
          <span>控制与诊断面板</span>
          <span class="badge">打开</span>
        </button>
        <button type="button" class="item ${bgmOn ? 'active' : ''}" id="fab-bgm">
          <span>BGM 后台播放</span>
          <span class="badge">${bgmOn ? '开' : '关'}</span>
        </button>
        <div class="sep"></div>
        <button type="button" class="item muted" id="fab-hide">
          <span>隐藏悬浮入口</span>
          <span>×</span>
        </button>
      </div>
    `;

    this.bindEvents();
  }

  private bindEvents(): void {
    if (!this.shadow) return;
    const pill = this.shadow.getElementById('sczh-fab-pill') as HTMLButtonElement | null;
    if (pill) {
      let dragging = false;
      let moved = false;
      let startX = 0;
      let startY = 0;
      let startLeft = 0;
      let startTop = 0;
      let currentLeft = 0;
      let currentTop = 0;

      const onPointerMove = (ev: PointerEvent) => {
        if (!dragging) return;
        const dx = ev.clientX - startX;
        const dy = ev.clientY - startY;
        if (!moved && Math.hypot(dx, dy) >= DRAG_THRESHOLD_PX) {
          moved = true;
          this.menuOpen = false;
          const pop = this.shadow?.getElementById('sczh-fab-pop');
          if (pop) pop.style.display = 'none';
          pill.classList.add('dragging');
        }
        if (!moved) return;
        const { vw, vh } = this.getViewportSize();
        currentLeft = Math.min(Math.max(0, startLeft + dx), Math.max(0, vw - 34));
        currentTop = Math.min(Math.max(8, startTop + dy), Math.max(8, vh - PILL_HEIGHT - 8));
        pill.style.left = `${Math.round(currentLeft)}px`;
        pill.style.right = 'auto';
        pill.style.top = `${Math.round(currentTop)}px`;
      };

      const finishDrag = (ev: PointerEvent) => {
        if (!dragging) return;
        dragging = false;
        pill.classList.remove('dragging');
        if (typeof pill.releasePointerCapture === 'function') {
          try {
            pill.releasePointerCapture(ev.pointerId);
          } catch {
            // Ignore capture errors
          }
        }
        if (moved) {
          const { vw, vh } = this.getViewportSize();
          this.position = snapFloatingPosition({
            centerX: currentLeft + 17,
            top: currentTop,
            viewportWidth: vw,
            viewportHeight: vh,
            pillHeight: PILL_HEIGHT,
          });
          this.persistPosition(this.position);
          this.render();
        } else {
          this.menuOpen = !this.menuOpen;
          this.render();
        }
      };

      pill.addEventListener('pointerdown', (ev: PointerEvent) => {
        if (ev.button !== 0 && ev.pointerType === 'mouse') return;
        dragging = true;
        moved = false;
        startX = ev.clientX;
        startY = ev.clientY;
        const rect = pill.getBoundingClientRect();
        startLeft = rect.left;
        startTop = rect.top;
        currentLeft = rect.left;
        currentTop = rect.top;
        if (typeof pill.setPointerCapture === 'function') {
          try {
            pill.setPointerCapture(ev.pointerId);
          } catch {
            // Ignore capture errors
          }
        }
      });
      pill.addEventListener('pointermove', onPointerMove);
      pill.addEventListener('pointerup', finishDrag);
      pill.addEventListener('pointercancel', finishDrag);
    }

    this.shadow.getElementById('fab-bilingual')?.addEventListener('click', () => {
      this.menuOpen = false;
      this.render();
      this.options.onOpenBilingual();
    });
    this.shadow.getElementById('fab-mt')?.addEventListener('click', () => {
      this.menuOpen = false;
      this.render();
      this.options.onOpenMt();
    });
    this.shadow.getElementById('fab-diag')?.addEventListener('click', () => {
      this.menuOpen = false;
      this.render();
      this.options.onOpenDiagnostics();
    });
    this.shadow.getElementById('fab-bgm')?.addEventListener('click', () => {
      const next = this.options.onToggleBgmBackground();
      this.render();
      showToast(`BGM 后台播放已${next ? '开启（切后台不断音）' : '关闭'}`, { variant: 'info' });
    });
    this.shadow.getElementById('fab-hide')?.addEventListener('click', () => {
      this.setVisible(false, true);
      showToast('悬浮入口已隐藏（可在油猴菜单或控制面板中重新显示）', { variant: 'info' });
    });
  }
}
