import { describe, expect, it } from 'vitest';
import {
  BackgroundBgmController,
  BGM_BACKGROUND_STORAGE_KEY,
  readStoryHintsFlag,
  shouldBlockBlurEvent,
  STORY_HINTS_STORAGE_KEY,
  toggleStoryHintsFlag,
} from '../src/hooks';
import { createDefaultMtConfig } from '../src/translate';
import {
  computeDockedTopPx,
  detectDefaultFloatingEntryVisible,
  FLOATING_ENTRY_VISIBLE_KEY,
  FloatingEntry,
  formatBilingualModeLabel,
  formatMtSummaryLabel,
  registerUserscriptMenus,
  snapFloatingPosition,
  type BilingualSettingsPanel,
  type DiagnosticsPanel,
  type TranslateSettingsPanel,
} from '../src/ui';

class MemoryStorage implements Pick<Storage, 'getItem' | 'setItem'> {
  private map = new Map<string, string>();
  getItem(key: string): string | null {
    return this.map.get(key) ?? null;
  }
  setItem(key: string, value: string): void {
    this.map.set(key, value);
  }
}

class FakeEventTarget {
  private listeners = new Map<string, Array<{ fn: (ev: Event) => void; capture: boolean }>>();

  addEventListener(type: string, fn: (ev: Event) => void, options?: boolean | AddEventListenerOptions): void {
    const capture = typeof options === 'boolean' ? options : Boolean(options?.capture);
    const list = this.listeners.get(type) ?? [];
    list.push({ fn, capture });
    this.listeners.set(type, list);
  }

  removeEventListener(type: string, fn: (ev: Event) => void, options?: boolean | AddEventListenerOptions): void {
    const capture = typeof options === 'boolean' ? options : Boolean(options?.capture);
    const list = this.listeners.get(type);
    if (!list) return;
    this.listeners.set(
      type,
      list.filter((item) => !(item.fn === fn && item.capture === capture)),
    );
  }

  dispatch(type: string, target: unknown = this): { stopped: boolean } {
    let stopped = false;
    const ev = {
      type,
      target,
      stopImmediatePropagation: () => {
        stopped = true;
      },
    } as unknown as Event;

    const list = this.listeners.get(type) ?? [];
    const ordered = [...list.filter((l) => l.capture), ...list.filter((l) => !l.capture)];
    for (const entry of ordered) {
      if (stopped) break;
      entry.fn(ev);
    }
    return { stopped };
  }
}

describe('Background BGM playback controller', () => {
  it('defaults to off, passes through native visibility/blur, and spoofs cleanly when enabled', () => {
    const storage = new MemoryStorage();
    const fakeWin = new FakeEventTarget();
    const fakeDoc = new FakeEventTarget() as FakeEventTarget & {
      _hidden: boolean;
      _visibilityState: DocumentVisibilityState;
      _focused: boolean;
      hidden: boolean;
      visibilityState: DocumentVisibilityState;
      body: object;
      documentElement: object;
      hasFocus: () => boolean;
    };
    fakeDoc._hidden = true;
    fakeDoc._visibilityState = 'hidden';
    fakeDoc._focused = false;
    fakeDoc.body = { tagName: 'BODY' };
    fakeDoc.documentElement = { tagName: 'HTML' };
    Object.defineProperty(fakeDoc, 'hidden', {
      configurable: true,
      get: () => fakeDoc._hidden,
    });
    Object.defineProperty(fakeDoc, 'visibilityState', {
      configurable: true,
      get: () => fakeDoc._visibilityState,
    });
    fakeDoc.hasFocus = () => fakeDoc._focused;

    const controller = new BackgroundBgmController({
      doc: fakeDoc as unknown as Document,
      win: fakeWin as unknown as Window,
      storage,
    });

    expect(controller.isEnabled()).toBe(false);
    controller.install();

    let gameVisibilityHits = 0;
    let gameWindowBlurHits = 0;
    let inputBlurHits = 0;
    fakeDoc.addEventListener('visibilitychange', () => {
      gameVisibilityHits += 1;
    });
    fakeWin.addEventListener('blur', (ev) => {
      if ((ev.target as { tagName?: string })?.tagName === 'INPUT') {
        inputBlurHits += 1;
      } else {
        gameWindowBlurHits += 1;
      }
    });

    // While disabled: native values and events pass straight through
    expect(fakeDoc.hidden).toBe(true);
    expect(fakeDoc.visibilityState).toBe('hidden');
    expect(fakeDoc.hasFocus()).toBe(false);
    fakeDoc.dispatch('visibilitychange');
    fakeWin.dispatch('blur', fakeWin);
    expect(gameVisibilityHits).toBe(1);
    expect(gameWindowBlurHits).toBe(1);

    // Enable live: spoofs visibility & blocks tab/window mute events, persists to storage
    const changes: boolean[] = [];
    const unsub = controller.subscribe((v) => changes.push(v));
    expect(controller.toggle()).toBe(true);
    expect(storage.getItem(BGM_BACKGROUND_STORAGE_KEY)).toBe('on');
    expect(changes).toEqual([true]);

    expect(fakeDoc.hidden).toBe(false);
    expect(fakeDoc.visibilityState).toBe('visible');
    expect(fakeDoc.hasFocus()).toBe(true);

    fakeDoc.dispatch('visibilitychange');
    fakeWin.dispatch('blur', fakeWin);
    expect(gameVisibilityHits).toBe(1);
    expect(gameWindowBlurHits).toBe(1);

    // Form input blur must NEVER be blocked even while BGM background mode is active
    const fakeInput = { tagName: 'INPUT' } as unknown as EventTarget;
    expect(
      shouldBlockBlurEvent(
        { type: 'blur', target: fakeInput } as Event,
        fakeWin as unknown as Window,
        fakeDoc as unknown as Document,
      ),
    ).toBe(false);
    fakeWin.dispatch('blur', fakeInput);
    expect(inputBlurHits).toBe(1);

    // New controller reads persisted 'on' state
    const restored = new BackgroundBgmController({
      doc: fakeDoc as unknown as Document,
      win: fakeWin as unknown as Window,
      storage,
    });
    expect(restored.isEnabled()).toBe(true);

    // Disable live & uninstall cleanly restores original getters
    controller.setEnabled(false);
    expect(storage.getItem(BGM_BACKGROUND_STORAGE_KEY)).toBe('off');
    expect(fakeDoc.hidden).toBe(true);
    expect(fakeDoc.visibilityState).toBe('hidden');
    expect(fakeDoc.hasFocus()).toBe(false);
    unsub();
    controller.uninstall();
  });
});

describe('Mobile floating entry & panel helpers', () => {
  it('hides floating entry by default on PC desktops with GM menus, shows on mobile or menu-less browsers', () => {
    // Standard PC Firefox + Violentmonkey
    expect(
      detectDefaultFloatingEntryVisible({
        hasGmMenu: true,
        coarsePointer: false,
        maxTouchPoints: 0,
        userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64; rv:132.0) Gecko/20100101 Firefox/132.0',
      }),
    ).toBe(false);

    // X Browser pretending to be Desktop UA (no GM_registerMenuCommand)
    expect(
      detectDefaultFloatingEntryVisible({
        hasGmMenu: false,
        coarsePointer: false,
        maxTouchPoints: 0,
        userAgent: 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 Chrome/130.0.0.0 Safari/537.36',
      }),
    ).toBe(true);

    // Firefox Android / Kiwi touch device with GM menu
    expect(
      detectDefaultFloatingEntryVisible({
        hasGmMenu: true,
        coarsePointer: true,
        maxTouchPoints: 5,
        userAgent: 'Mozilla/5.0 (Android 14; Mobile; rv:132.0) Gecko/132.0 Firefox/132.0',
      }),
    ).toBe(true);
  });

  it('snaps dragged floating pill to nearest horizontal edge and clamps top ratio inside safe viewport', () => {
    const leftSnap = snapFloatingPosition({
      centerX: 120,
      top: 150,
      viewportWidth: 844,
      viewportHeight: 390,
    });
    expect(leftSnap.side).toBe('left');
    expect(leftSnap.topRatio).toBeGreaterThanOrEqual(0.06);
    expect(leftSnap.topRatio).toBeLessThanOrEqual(0.88);

    const rightSnap = snapFloatingPosition({
      centerX: 700,
      top: 9999,
      viewportWidth: 844,
      viewportHeight: 390,
    });
    expect(rightSnap.side).toBe('right');
    expect(rightSnap.topRatio).toBeLessThanOrEqual(0.88);

    // Clamps cleanly on short landscape viewports
    const dockedTop = computeDockedTopPx(0.95, 360, 42, 12, 16);
    expect(dockedTop).toBeLessThanOrEqual(360 - 16 - 42);
    expect(dockedTop).toBeGreaterThanOrEqual(12);
  });

  it('persists floating entry visibility toggle and formats compact panel labels', () => {
    const storage = new MemoryStorage();
    const entry = new FloatingEntry({
      getBilingualModeLabel: () => '方案 4A',
      getMtSummaryLabel: () => '已关闭',
      isBgmBackgroundEnabled: () => false,
      onOpenBilingual: () => {},
      onOpenMt: () => {},
      onOpenDiagnostics: () => {},
      onToggleBgmBackground: () => true,
      storage,
      deviceEnv: { hasGmMenu: true, coarsePointer: false, maxTouchPoints: 0, userAgent: 'Windows Firefox' },
    });

    expect(entry.isVisible()).toBe(false);
    expect(entry.toggleVisible()).toBe(true);
    expect(storage.getItem(FLOATING_ENTRY_VISIBLE_KEY)).toBe('on');

    const restored = new FloatingEntry({
      getBilingualModeLabel: () => '方案 4A',
      getMtSummaryLabel: () => '已关闭',
      isBgmBackgroundEnabled: () => false,
      onOpenBilingual: () => {},
      onOpenMt: () => {},
      onOpenDiagnostics: () => {},
      onToggleBgmBackground: () => true,
      storage,
      deviceEnv: { hasGmMenu: true, coarsePointer: false, maxTouchPoints: 0, userAgent: 'Windows Firefox' },
    });
    expect(restored.isVisible()).toBe(true);

    expect(formatBilingualModeLabel('off')).toBe('已关闭');
    expect(formatBilingualModeLabel('in-box')).toBe('方案 3');
    expect(formatBilingualModeLabel('float-jp')).toBe('方案 4A');
    expect(formatBilingualModeLabel('bottom-cn')).toBe('方案 4B');

    const defaultMt = createDefaultMtConfig();
    expect(formatMtSummaryLabel(defaultMt)).toBe('已关闭');
    expect(formatMtSummaryLabel({ ...defaultMt, enabled: true, provider: 'zhipu' })).toBe('智谱');
  });

  it('registers a concise 4-item userscript menu', () => {
    const names: string[] = [];
    const prev = (globalThis as Record<string, unknown>).GM_registerMenuCommand;
    (globalThis as Record<string, unknown>).GM_registerMenuCommand = (name: string) => {
      names.push(name);
    };
    try {
      registerUserscriptMenus({
        panel: { toggle: () => {} } as unknown as DiagnosticsPanel,
        bilingualPanel: { toggle: () => {} } as unknown as BilingualSettingsPanel,
        mtPanel: { toggle: () => {} } as unknown as TranslateSettingsPanel,
        onToggleBgmBackground: () => true,
      });
      expect(names).toHaveLength(4);
      expect(names[0]).toContain('打开控制与诊断面板');
      expect(names[1]).toBe('双语字幕设置');
      expect(names[2]).toBe('实时机翻设置');
      expect(names[3]).toBe('切换 BGM 后台播放');
    } finally {
      if (prev === undefined) {
        delete (globalThis as Record<string, unknown>).GM_registerMenuCommand;
      } else {
        (globalThis as Record<string, unknown>).GM_registerMenuCommand = prev;
      }
    }
  });

  it('defaults story bottom hint toasts to off and persists toggle state', () => {
    const storage = new MemoryStorage();
    expect(readStoryHintsFlag(storage)).toBe(false);

    expect(toggleStoryHintsFlag(storage)).toBe(true);
    expect(storage.getItem(STORY_HINTS_STORAGE_KEY)).toBe('on');
    expect(readStoryHintsFlag(storage)).toBe(true);

    expect(toggleStoryHintsFlag(storage)).toBe(false);
    expect(storage.getItem(STORY_HINTS_STORAGE_KEY)).toBe('off');
    expect(readStoryHintsFlag(storage)).toBe(false);
  });
});
