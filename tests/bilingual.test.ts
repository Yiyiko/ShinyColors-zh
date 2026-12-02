import { describe, expect, it, vi } from 'vitest';
import {
  applyStoryTranslation,
  BilingualStore,
  computeInBoxLayout,
  estimateTextWidth,
  STORY_TAG_MARKER,
} from '../src/core';
import { parseStoryCsv } from '../src/data';
import { StoryEditorStore } from '../src/dev/story-editor';
import { installTextHook } from '../src/hooks/text';
import type { HookContext } from '../src/hooks/types';
import type { BilingualOverlay } from '../src/ui/bilingual-overlay';
import { DiagnosticsStore } from '../src/ui/diagnostics-panel';

describe('Bilingual subtitle core & Pixi hook integration', () => {
  it('sanitizes config values and supports bidirectional JP<->ZH lookup with story tag marker', () => {
    const store = new BilingualStore({
      initialConfig: { mode: 'in-box', inBoxJpScale: 0.2, overlayOpacity: 5 },
    });
    const cfg = store.getConfig();
    expect(cfg.mode).toBe('in-box');
    expect(cfg.inBoxJpScale).toBe(0.5);
    expect(cfg.overlayOpacity).toBe(0.98);

    const observed: string[] = [];
    const unsub = store.subscribe((c) => observed.push(c.mode));
    store.updateConfig({ mode: 'bottom-cn' });
    expect(observed).toEqual(['bottom-cn']);
    unsub();

    store.registerPair(
      '……と、こんな感じかな\nもし何かあったらなんでも相談してくれ',
      '……大致就是这些内容了，\n要是有什么问题，随时找我商量。',
      '制作人',
    );

    const hitByTaggedZh = store.lookup(
      `${STORY_TAG_MARKER}……大致就是这些内容了，\n要是有什么问题，随时找我商量。`,
    );
    expect(hitByTaggedZh?.jp).toContain('こんな感じかな');
    expect(hitByTaggedZh?.speaker).toBe('制作人');

    const hitByJp = store.lookup('……と、こんな感じかな\nもし何かあったらなんでも相談してくれ');
    expect(hitByJp?.zh).toContain('随时找我商量');
  });

  it('computes overflow-safe in-box layout for both normal and 42-char long lines', () => {
    const jpLong =
      '次のライブは普段より規模も大きくて、プレッシャーも相当かかると思うけど\n美琴ならきっとステージの上で最高のパフォーマンスを見せてくれるって信じてるよ';
    const cnLong =
      '下次演出的规模比平时大得多，身上的压力肯定也会相当沉重，\n不过我相信美琴一定能在舞台上展现出最棒的演出表现的。';

    const maxWidth = 840;
    const maxHeight = 120;
    const layout = computeInBoxLayout({
      jp: jpLong,
      cn: cnLong,
      baseFontSize: 28,
      baseLineHeight: 38,
      maxWidth,
      maxHeight,
      jpScale: 0.68,
      cnScale: 0.92,
    });

    expect(layout.jpFontSize).toBeLessThan(layout.cnFontSize);
    expect(layout.cnOffsetY).toBeGreaterThan(layout.jpOffsetY);
    expect(layout.totalHeight).toBeLessThanOrEqual(maxHeight);

    for (const line of layout.jpText.split('\n')) {
      expect(estimateTextWidth(line, layout.jpFontSize)).toBeLessThanOrEqual(maxWidth);
    }
    for (const line of layout.cnText.split('\n')) {
      expect(estimateTextWidth(line, layout.cnFontSize)).toBeLessThanOrEqual(maxWidth);
    }
  });

  it('registers matched story pairs via applyStoryTranslation onLineMatched callback', () => {
    const csv = [
      'id,name,text,trans',
      '1000000000001,美琴,おはよう,早上好',
      'info,produce_events/1.json,,',
      '译者,测试,,',
    ].join('\n');
    const parsed = parseStoryCsv(csv);
    const bilingual = new BilingualStore({ initialConfig: { mode: 'off' } });
    const items = [{ id: '1000000000001', speaker: '美琴', text: 'おはよう' }];

    applyStoryTranslation(items, {
      story: parsed,
      tagMarker: STORY_TAG_MARKER,
      onLineMatched: (jp, zh, speaker) => bilingual.registerPair(jp, zh, speaker),
    });

    expect(items[0].text).toBe(`${STORY_TAG_MARKER}早上好`);
    expect(bilingual.lookup(items[0].text)?.jp).toBe('おはよう');
  });

  it('switches cleanly across off / in-box / float-jp / bottom-cn in installTextHook and restores base styles', async () => {
    const bilingual = new BilingualStore({ initialConfig: { mode: 'in-box' } });
    bilingual.registerPair('もし何かあったら相談してくれ', '要是有什么问题随时找我商量');

    const overlayCalls: string[] = [];
    const mockOverlay = {
      showPair: vi.fn((p) => overlayCalls.push(`show:${p.jp}|${p.zh}`)),
      hide: vi.fn(() => overlayCalls.push('hide')),
      syncPosition: vi.fn(),
    } as unknown as BilingualOverlay;

    const children: FakeText[] = [];
    const parent = {
      visible: true,
      alpha: 1,
      addChild: (c: FakeText) => {
        children.push(c);
        return c;
      },
    };

    class FakeText {
      _text = '';
      text = '';
      x = 104;
      y = 660;
      visible = true;
      alpha = 1;
      parent = parent;
      style: Record<string, unknown>;
      typedLog: string[] = [];

      constructor(text = '', style: Record<string, unknown> = {}) {
        this.text = text;
        this._text = text;
        this.style = { fontSize: 28, lineHeight: 38, ...style };
      }

      typeText(text: string): string {
        this.text = text;
        this._text = text;
        this.typedLog.push(text);
        return text;
      }

      updateText(): void {
        // noop
      }
    }

    const fakeRepo = {
      getCommonTextMap: async () => new Map<string, string>(),
      getTypeTextMap: async () => new Map<string, string>(),
      getIdolNameMap: async () => new Map<string, string>(),
    };

    const ctx = {
      modules: {
        AOBA: { value: { Text: FakeText }, id: 1, source: 'test' },
      },
      repo: fakeRepo,
      diag: new DiagnosticsStore(),
      editor: new StoryEditorStore(),
      bilingual,
      bilingualOverlay: mockOverlay,
    } as unknown as HookContext;

    const res = await installTextHook(ctx);
    expect(res.status).toBe('ok');

    const mainText = new FakeText('', { fontSize: 28, lineHeight: 38 });
    // 1. Plan 3 (in-box): main text shows CN, sibling aux text created for JP on top
    mainText.typeText(`${STORY_TAG_MARKER}要是有什么问题随时找我商量`);
    expect(children).toHaveLength(1);
    const auxJp = children[0];
    expect(auxJp.visible).toBe(true);
    expect(auxJp.text).toBe(`${STORY_TAG_MARKER}もし何かあったら相談してくれ`);
    expect(Number(auxJp.style.fontSize)).toBeLessThan(Number(mainText.style.fontSize));
    expect(mainText.y).toBeGreaterThan(auxJp.y);
    expect(mockOverlay.hide).toHaveBeenCalled();

    // 2. Live switch to Plan 4B (bottom-cn): main box switches to JP, base style restored, overlay shows pair
    bilingual.updateConfig({ mode: 'bottom-cn' });
    expect(auxJp.visible).toBe(false);
    expect(mainText.style.fontSize).toBe(28);
    expect(mainText.y).toBe(660);
    expect(mainText.text).toBe(`${STORY_TAG_MARKER}もし何かあったら相談してくれ`);
    expect(mockOverlay.showPair).toHaveBeenCalledTimes(1);

    // 3. Live switch to Plan 4A (float-jp): main box switches back to CN, overlay shows pair
    bilingual.updateConfig({ mode: 'float-jp' });
    expect(mainText.text).toBe(`${STORY_TAG_MARKER}要是有什么问题随时找我商量`);
    expect(mockOverlay.showPair).toHaveBeenCalledTimes(2);

    // 4. Live switch to off: base style restored, aux hidden, overlay hidden, main stays CN
    bilingual.updateConfig({ mode: 'off' });
    expect(auxJp.visible).toBe(false);
    expect(mainText.style.fontSize).toBe(28);
    expect(mainText.y).toBe(660);
    expect(mainText.text).toBe(`${STORY_TAG_MARKER}要是有什么问题随时找我商量`);
    expect(overlayCalls[overlayCalls.length - 1]).toBe('hide');
  });

  it('tracks updateText-only story rendering while mode is off and activates immediately upon switching', async () => {
    const bilingual = new BilingualStore({ initialConfig: { mode: 'off' } });
    bilingual.beginStory();
    bilingual.registerPair(
      '毎月テーマを決めて講師を呼ぶ番組だから\n灯織がアシスタントをするのは4回になる',
      '这节目每月定一个主题、请讲师来\n所以灯织要当助手的就是4次',
      '制作人',
    );

    const mockOverlay = {
      showPair: vi.fn(),
      hide: vi.fn(),
      syncPosition: vi.fn(),
    } as unknown as BilingualOverlay;

    const children: FakeUpdateOnlyText[] = [];
    const parent = {
      visible: true,
      alpha: 1,
      addChild: (c: FakeUpdateOnlyText) => {
        children.push(c);
        return c;
      },
    };

    class FakeUpdateOnlyText {
      _text = '';
      text = '';
      x = 104;
      y = 660;
      visible = true;
      alpha = 1;
      parent = parent;
      style: Record<string, unknown>;

      constructor(text = '', style: Record<string, unknown> = {}) {
        this.text = text;
        this._text = text;
        this.style = { fontSize: 28, lineHeight: 38, ...style };
      }

      updateText(): void {
        // simulated PIXI.Text.updateText
      }
    }

    const fakeRepo = {
      getCommonTextMap: async () => new Map<string, string>(),
      getTypeTextMap: async () => new Map<string, string>(),
      getIdolNameMap: async () => new Map<string, string>(),
    };

    const ctx = {
      modules: { AOBA: { value: { Text: FakeUpdateOnlyText }, id: 1, source: 'test' } },
      repo: fakeRepo,
      diag: new DiagnosticsStore(),
      editor: new StoryEditorStore(),
      bilingual,
      bilingualOverlay: mockOverlay,
    } as unknown as HookContext;

    await installTextHook(ctx);

    const dialog = new FakeUpdateOnlyText();
    // Simulate story dialog rendering via updateText while mode is still 'off' (prefix -> full line)
    dialog._text = `${STORY_TAG_MARKER}这节目每月`;
    dialog.updateText();
    dialog._text = `${STORY_TAG_MARKER}这节目每月定一个主题、请讲师来\n所以灯织要当助手的就是4次`;
    dialog.updateText();
    expect(mockOverlay.showPair).not.toHaveBeenCalled();

    // User opens bilingual panel mid-scene and selects Plan 4A (float-jp) -> must trigger immediately!
    bilingual.updateConfig({ mode: 'float-jp' });
    expect(mockOverlay.showPair).toHaveBeenCalledTimes(1);
    expect(mockOverlay.showPair).toHaveBeenCalledWith(
      expect.objectContaining({
        jp: '毎月テーマを決めて講師を呼ぶ番組だから\n灯織がアシスタントをするのは4回になる',
      }),
    );

    // Switch to Plan 3 (in-box) -> sibling JP text created & shown immediately!
    bilingual.updateConfig({ mode: 'in-box' });
    expect(children).toHaveLength(1);
    expect(children[0].visible).toBe(true);
    expect(children[0].text).toContain('毎月テーマを決めて');

    // Switch to Plan 4B (bottom-cn) -> main dialog switches to JP & overlay updated
    bilingual.updateConfig({ mode: 'bottom-cn' });
    expect(dialog.text).toContain('毎月テーマを決めて');
    expect(mockOverlay.showPair).toHaveBeenCalledTimes(2);
  });

  it('reveals secondary JP small text and DOM overlay progressively character-by-character in sync with main text', async () => {
    const bilingual = new BilingualStore({ initialConfig: { mode: 'in-box' } });
    bilingual.beginStory();
    bilingual.registerPair('もし何かあったら相談してくれ', '要是有什么问题随时找我商量');

    const overlayRatios: number[] = [];
    const mockOverlay = {
      showPair: vi.fn((_p, ratio = 1) => overlayRatios.push(ratio)),
      hide: vi.fn(),
      syncPosition: vi.fn(),
    } as unknown as BilingualOverlay;

    const children: FakeTypewriterText[] = [];
    const parent = {
      visible: true,
      alpha: 1,
      addChild: (c: FakeTypewriterText) => {
        children.push(c);
        return c;
      },
    };

    class FakeTypewriterText {
      _text = '';
      text = '';
      x = 104;
      y = 660;
      visible = true;
      alpha = 1;
      parent = parent;
      style: Record<string, unknown> = { fontSize: 28, lineHeight: 38 };

      constructor(text = '', style: Record<string, unknown> = {}) {
        this.text = text;
        this._text = text;
        this.style = { fontSize: 28, lineHeight: 38, ...style };
      }

      updateText(): void {
        // noop
      }
    }

    const ctx = {
      modules: { AOBA: { value: { Text: FakeTypewriterText }, id: 1, source: 'test' } },
      repo: {
        getCommonTextMap: async () => new Map<string, string>(),
        getTypeTextMap: async () => new Map<string, string>(),
        getIdolNameMap: async () => new Map<string, string>(),
      },
      diag: new DiagnosticsStore(),
      editor: new StoryEditorStore(),
      bilingual,
      bilingualOverlay: mockOverlay,
    } as unknown as HookContext;

    await installTextHook(ctx);
    const dialog = new FakeTypewriterText();

    // Frame 1: very first character revealed -> sequential cursor matches immediately!
    dialog._text = `${STORY_TAG_MARKER}要`;
    dialog.updateText();
    expect(children).toHaveLength(1);
    const jpFrame1 = children[0].text.slice(STORY_TAG_MARKER.length);
    expect(jpFrame1.length).toBeGreaterThanOrEqual(1);
    expect(jpFrame1.length).toBeLessThan(5);

    // Frame 2: halfway through Chinese -> JP small text reveals ~halfway
    dialog._text = `${STORY_TAG_MARKER}要是有什么问`;
    dialog.updateText();
    const jpFrame2 = children[0].text.slice(STORY_TAG_MARKER.length);
    expect(jpFrame2.length).toBeGreaterThan(jpFrame1.length);
    expect(jpFrame2.length).toBeLessThan('もし何かあったら相談してくれ'.length);

    // Frame 3: full Chinese -> full JP
    dialog._text = `${STORY_TAG_MARKER}要是有什么问题随时找我商量`;
    dialog.updateText();
    expect(children[0].text).toBe(`${STORY_TAG_MARKER}もし何かあったら相談してくれ`);

    // Verify Plan 4A also passes progressive ratios to overlay
    bilingual.updateConfig({ mode: 'float-jp' });
    overlayRatios.length = 0;
    dialog._text = `${STORY_TAG_MARKER}要是`;
    dialog.updateText();
    dialog._text = `${STORY_TAG_MARKER}要是有什么问题随时找我商量`;
    dialog.updateText();
    expect(overlayRatios).toHaveLength(2);
    expect(overlayRatios[0]).toBeLessThan(0.3);
    expect(overlayRatios[1]).toBe(1);
  });
});
