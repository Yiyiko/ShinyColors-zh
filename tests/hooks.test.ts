import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it, vi } from 'vitest';
import { mergeCsvRowsByPriority } from '../pipeline/merge';
import { MemoryCache } from '../src/data/cache-idb';
import { DataRepository } from '../src/data/repository';
import { StoryEditorStore } from '../src/dev/story-editor';
import {
  installApiHook,
  installFontHook,
  installPhraseHook,
  installResourceHook,
  installStoryHook,
  installTextHook,
} from '../src/hooks';
import type { LocateResult, ModuleName } from '../src/locator';
import { createDefaultMtConfig, RuntimeTranslator } from '../src/translate';
import { DiagnosticsStore } from '../src/ui/diagnostics-panel';
import * as toastMod from '../src/ui/toast';

function createMockRepo(): DataRepository {
  const files: Record<string, string> = {
    'manifest.json': JSON.stringify({
      version: '0.2.0',
      generatedAt: '2026-11-27T00:00:00Z',
      upstreamCommit: 'dce16464',
      files: {
        'story-index.json': 'h_idx',
        'picture.json': 'h_pic',
        'data/phrase.csv': 'h_phr',
        'data/common.csv': 'h_com',
        'data/type-text.csv': 'h_typ',
        'data/comm-story.csv': 'h_cst',
        'data/name.csv': 'h_nam',
        'data/etc/idol-name.csv': 'h_idn',
        'data/etc/mission.csv': 'h_mis',
        'data/etc/item.csv': 'h_itm',
        'data/skill.csv': 'h_skl',
        'data/title.csv': 'h_ttl',
        'data/profile.csv': 'h_prf',
        'data/etc/support-skill.csv': 'h_ssk',
        'data/etc/grad-skill.csv': 'h_gsk',
        'data/etc/ex-skill.csv': 'h_exk',
        'data/etc/idol-filter.csv': 'h_flt',
        'data/etc/poker.csv': 'h_pkr',
        'data/etc/joint-fes.csv': 'h_jfs',
        'data/etc/image.csv': 'h_img',
        'data/image/album_parts.webp': 'h_img1',
        'data/picture/card/1.jpg': 'h_pic1',
        'data/font/heiti.woff2': 'h_fnt1',
        'data/font/yuanti.woff2': 'h_fnt2',
      },
    }),
    'story-index.json': JSON.stringify([['mypage_communications/1001.json', 'abcd1234']]),
    'picture.json': JSON.stringify([['card/1.jpg', 'h_pic1']]),
    'data/story/abcd1234.csv': [
      'id,name,text,trans',
      '1001000000001,真乃,おはよう,早上好',
      'select,,行く,出发',
      'info,mypage_communications/1001.json,,',
      '译者,测试译者,,',
    ].join('\n'),
    'data/phrase.csv': 'id,text,trans\nhome.btn,ホーム,主页\n',
    'data/common.csv': 'text,trans\n昇格ライン,升格分数线\n',
    'data/type-text.csv': [
      'text,trans',
      '頑張ろう！,加油！',
      'こんにちは\\n世界,你好\\n世界',
      'プロデューサーさん、シーズン１が終了しました\\n次も頑張っていきましょう～,制作人，第一季度结束了\\n接下来也继续加油吧～',
      'プロデュースお疲れ様でした\\nこの後は、フェスへ参加してみましょう！,制作人辛苦了\\n那么等一下试试参加Fes吧！',
      'ご苦労だったな。次回も頑張ってもらうぞ！\\n期待しているからな,辛苦你了。下次也要继续加油哦！\\n我很期待你的表现',
    ].join('\n') + '\n',
    'data/comm-story.csv': 'text,trans\nお疲れ様,辛苦了\n',
    'data/name.csv': 'name,trans\nプロデューサー,制作人\n真乃,真乃\n',
    'data/etc/idol-name.csv': 'name,trans\n櫻木真乃,樱木真乃\n風野 灯織,风野 灯织\n',
    'data/etc/mission.csv': 'text,trans,type\nフェスをプレイしよう,进行1次Fes,text\n',
    'data/etc/item.csv': 'text,trans,type\nキーホルダー,钥匙链,text\n',
    'data/skill.csv': [
      'text,trans,type',
      'Vocal,Vo,noun',
      'Dance,Da,noun',
      'Visual,Vi,noun',
      '思い出ゲージ,回忆值,noun',
      '編成アイドル,编成偶像,noun',
      '$noun＆$noun＆$noun$percentUP,$1＆$2＆$3$4UP,',
      '$noun$percentUP,$1提升$2,',
      '$nameのアピール倍率$num倍UP,$1的Appeal倍率$2倍UP,',
      'デュエット[$noun],二重奏[$1],',
      '[条件:$numターン以前],[条件:$1回合前],',
      '[確率:$percent],[概率:$1],',
      '[最大:$num回],[最多:$1次],',
      '[コスト:$num],[消耗:$1],',
      'プラスアピール,Plus Appeal,',
      'グローアップアピール,Grow Up Appeal,',
      'ライブスキル生成,演出技能生成,',
      '交換数UP,交换数UP,',
      '[$num回],[$1次],',
      'コメティック,CoMETIK,noun',
    ].join('\n') + '\n',
    'data/title.csv': 'text,trans,type\nW.I.N.G.編,W.I.N.G.篇,text\n',
    'data/profile.csv': 'id,unit,hobby\n1,illumination STARS,散步\n',
    'data/etc/support-skill.csv': [
      'text,trans,type',
      'プロデュース開始時に絆$num,培育开始时羁绊$1,',
      '一緒に$nounをすると$noun$num,一起参加$1时$2$3,',
      '発動タームでの$nounの$nounを＋$uk％,发动时的$1的$2＋$3％,',
      '$noun％UP,$1％UP,',
      'ボーカルレッスン,声乐课,noun',
      '集中力,集中力,noun',
      'ライブスキル,演出技能,noun',
      'PERFECT確率,PERFECT概率,noun',
    ].join('\n') + '\n',
    'data/etc/grad-skill.csv': [
      'text,trans,type',
      'すべての$nounを$percent,所有的$1$2,',
      'アピール値,Appeal值,noun',
      '思い出,回忆,',
      'アピールUP（思い出$uk）,AppealUP（$1回忆值）,',
      'アピールUP（思い出高）,AppealUP（高回忆值）,text',
      'アピールUP（思い出低）,AppealUP（低回忆值）,text',
      '人気者,人气之星,text',
      'パーフェクトリィ,无暇,text',
      'ロマンチスト,浪漫主义者,text',
      'メンタリスト,心理大师,text',
      'スペシャリスト（ボーカル）,专家（Vocal）,text',
      'クイックスタート,快速启动,text',
      'スパート,冲刺,text',
      'エース（Vocal）,王牌（Vocal）,text',
      '※習得可能アビリティ,※可习得能力,',
      'G.R.A.D.予選,G.R.A.D.预选,',
      'G.R.A.D.決勝,G.R.A.D.决胜,',
      'エントリーライブ成功,入门Live成功,',
      'エントリーライブ,入门Live,',
      'オールラウンダー,全才,',
      '全ブロックのファン満足度$percent以上,全区域的粉丝满足度$1以上,',
      'いずれかのひらめき,任意灵感,text',
      '歌唱力のはばたき,歌唱力之振翼,text',
      'フェスユニット編成時に$nounボーナスを$percent,编入Fes队伍时$1加成$2,',
      'フェスユニット編成時にすべての基礎能力値$percent,编入Fes队伍时所有基础能力值$1,',
      'Vocal,Vocal,noun',
    ].join('\n') + '\n',
    'data/etc/ex-skill.csv': 'text,trans,type\n$noun初期値,$1初始值,\nVocal,Vo,noun\n',
    'data/etc/idol-filter.csv': [
      'text,trans',
      'ボーカルマスタリー,Vo精通',
      'アピールUP,Appeal UP',
      '快晴,晴朗',
      'キュート,可爱',
      'ハイペース,快节奏',
      'ダンスアドバイス,舞蹈建议',
      'ダンス用のアドバイス,舞蹈用建议',
      'メンタル UP,Mental UP',
      'ステータス,属性',
    ].join('\n') + '\n',
    'data/etc/poker.csv': [
      'text,trans,type',
      'ワンペア,一对,hand',
      'スリーカード,三条,hand',
      'フラッシュ,同花,hand',
      'Ⅰ,Ⅰ,roman',
      'Ⅲ,Ⅲ,roman',
      'テクニック,技术,text',
      'センス,美感,text',
      '＋センス,＋美感,text',
      'フォトカード回収,卡牌回收,text',
      'センスの芽生え,美感萌芽,text',
      '"{pos1}得点時、センス＋4","{pos1}得分时，美感＋4",text',
      'マイペース,我行我素,text',
      '基本,基础,text',
      '基本デザイン,基础样式,text',
      '初期設定,初始设置,text',
      '初期設定の背景,初始设置背景,text',
      '２８３デザイン（青）,283样式（蓝）,text',
      '最初から所持,初始持有,text',
      '[条件:$handを累計$num回確定]$hand　テクニック$num,[条件:累计确定$2次$1]$3　技术$4,exp',
      '[条件:$handを累計$num回確定]$hand　センス$num,[条件:累计确定$2次$1]$3　美感$4,exp',
      '$hand　センス$num,$1　美感$2,exp',
      '$handT$roman,$1T$2,exp',
      '$handS$roman,$1S$2,exp',
      '＋センス$roman,＋美感$1,exp',
      'チャージ：$handを$num回確定する,充能：确定$2次$1,exp',
      '確定時、センス$num,确定时，美感$1,exp',
      'テクニック$num,技术$1,exp',
      'ユニット$num,组合$1,exp',
      'グループ$num,小组$1,exp',
      '２８３ステージ~$num年$num月~,283舞台～$1年$2月～,exp',
    ].join('\n') + '\n',
    'data/etc/joint-fes.csv': [
      'text,trans,type',
      '衣装解放数,服装解锁数,text',
      '特殊行動なし。,无特殊行动。,text',
      'くもり,多云,text',
      'キュート,可爱,text',
      'スローペース,慢节奏,text',
      'ボーカルスタジオ【マッチライブ専用】,声乐录音室【Match Live专用】,text',
      'エリア$num,区域$1,exp',
      'ステージ$num,舞台$1,exp',
      '初めてエリア$numをクリアした,首次通关区域$1,exp',
      '全アイドルのVocal基礎能力を$num【マッチライブ】,全体偶像的Vocal基础能力$1【Match Live】,exp',
    ].join('\n') + '\n',
    'data/etc/image.csv': 'name,url,version\nimages/ui/album/parts.json_image,album_parts.png,19\n',
  };

  return new DataRepository({
    cache: new MemoryCache(),
    customSource: 'https://mock.local/',
    fetcher: async (url: string) => {
      const clean = url.replace('https://mock.local/', '').split('?')[0];
      if (clean in files) return files[clean];
      throw new Error(`404 ${clean}`);
    },
  });
}

function makeModules(overrides: Partial<Record<ModuleName, unknown>> = {}): Record<ModuleName, LocateResult> {
  const names: ModuleName[] = [
    'AOBA',
    'SCENARIO',
    'SCENARIO_WRAPPER',
    'PHRASE',
    'WEBP',
    'TRACK_MANAGER',
    'ASSET_MAP',
    'API_CLIENT',
  ];
  const out = {} as Record<ModuleName, LocateResult>;
  for (const name of names) {
    const value = overrides[name] ?? null;
    out[name] = { name, id: value ? '100' : null, value, source: value ? 'hint' : 'not-found' };
  }
  return out;
}

describe('P3 feature hooks end-to-end with mock game modules', () => {
  it('installs story hook, translates lines/select/speaker, updates diagnostics and supports export', async () => {
    const repo = createMockRepo();
    const diag = new DiagnosticsStore();
    const editor = new StoryEditorStore();
    const scenario = {
      load: vi.fn(async (_p: string) => [
        { id: '1001000000001', speaker: '真乃', text: 'おはよう' },
        { speaker: 'プロデューサー', text: 'お疲れ様' },
        { select: '行く' },
      ]),
    };

    const res = installStoryHook({
      modules: makeModules({ SCENARIO: scenario }),
      repo,
      diag,
      editor,
      showStoryHints: false,
    });
    expect(res.status).toBe('ok');

    const loaded = (await scenario.load('/assets/json/mypage_communications/1001.json')) as any[];
    expect(loaded[0].text).toBe('\u200c早上好');
    expect(loaded[1].speaker).toBe('制作人');
    expect(loaded[1].text).toBe('\u200c辛苦了');
    expect(loaded[2].select).toBe('出发');

    const snap = diag.getSnapshot();
    expect(snap.lastStory?.coveragePct).toBe(100);
    expect(snap.lastStory?.translator).toBe('测试译者');

    const exported = editor.exportLastStoryCsv('测试译者');
    expect(exported?.content).toContain('info,mypage_communications/1001.json,,');

    // Prelude / local-master home voice JSONs loaded via SCENARIO.load
    const voiceScenario = {
      load: vi.fn(async (_p: string) => [
        { id: '1', comment: 'こんにちは　世界', speakerName: '灯織' },
        { id: '2', comment: 'プレリュード未翻訳ボイス' },
      ]),
    };
    installStoryHook({
      modules: makeModules({ SCENARIO: voiceScenario }),
      repo,
      diag,
      editor,
      showStoryHints: false,
    });
    const voices = (await voiceScenario.load(
      '/assets/sounds/json/prelude_mypage_voices/002/mypage_comments.json',
    )) as any[];
    expect(voices[0].comment).toBe('你好\n世界');
    expect(voices[0].speakerName).toBe('灯织');
    expect(editor.getUntranslatedVoiceCount()).toBe(1);

    // Untranslated story falls back to RuntimeTranslator while translated story never invokes MT
    const mtHttp = vi.fn(async () => ({
      status: 200,
      text: JSON.stringify(['实时机翻台词']),
    }));
    const translator = new RuntimeTranslator({
      cache: new MemoryCache(),
      http: mtHttp,
      config: { ...createDefaultMtConfig(), enabled: true },
    });
    const untransScenario = {
      load: vi.fn(async (_p: string) => [{ id: '2001000000001', speaker: '真乃', text: '新しいセリフ' }]),
    };
    installStoryHook({
      modules: makeModules({ SCENARIO: untransScenario }),
      repo,
      diag,
      editor,
      translator,
      showStoryHints: false,
    });
    const mtLoaded = (await untransScenario.load('/assets/json/produce_events/999999.json')) as any[];
    expect(mtLoaded[0].text).toBe('\u200c实时机翻台词');
    expect(diag.getSnapshot().lastStory?.isAI).toBe(true);
    expect(diag.getSnapshot().lastStory?.translator).toContain('实时机翻');
    expect(mtHttp).toHaveBeenCalledTimes(1);
  });

  it('defaults story bottom hint toasts to off and toggles them dynamically without reload', async () => {
    const repo = createMockRepo();
    const diag = new DiagnosticsStore();
    const editor = new StoryEditorStore();
    editor.setPreviewCsv(
      [
        'id,name,text,trans',
        '3001000000001,真乃,おはよう,本地预览译文',
        'info,game_event_communications/400110001.json,,',
      ].join('\n'),
    );

    const toastSpy = vi.spyOn(toastMod, 'showToast').mockImplementation(() => {});
    try {
      let hintsEnabled = false;
      const scenario = {
        load: vi.fn(async (_p: string) => [
          { id: '3001000000001', speaker: '真乃', text: 'おはよう' },
        ]),
      };

      installStoryHook({
        modules: makeModules({ SCENARIO: scenario }),
        repo,
        diag,
        editor,
        showStoryHints: () => hintsEnabled,
      });

      // Off by default: neither local preview nor untranslated story pops up bottom toast
      await scenario.load('/assets/json/game_event_communications/400110001.json');
      await scenario.load('/assets/json/produce_events/888888.json');
      expect(toastSpy).not.toHaveBeenCalled();

      // Turn on dynamically: takes effect immediately on next story load
      hintsEnabled = true;
      await scenario.load('/assets/json/game_event_communications/400110001.json');
      expect(toastSpy).toHaveBeenCalledTimes(1);
      expect(toastSpy.mock.calls[0][0]).toContain('正在预览本地剧情译文');

      await scenario.load('/assets/json/produce_events/888888.json');
      expect(toastSpy).toHaveBeenCalledTimes(2);
      expect(toastSpy.mock.calls[1][0]).toContain('该剧情暂无中文译文');

      // Turn back off dynamically: silenced again
      hintsEnabled = false;
      await scenario.load('/assets/json/game_event_communications/400110001.json');
      expect(toastSpy).toHaveBeenCalledTimes(2);
    } finally {
      toastSpy.mockRestore();
    }
  });

  it('installs phrase hook safely before init() is called', async () => {
    const repo = createMockRepo();
    const diag = new DiagnosticsStore();
    const editor = new StoryEditorStore();
    let initializedPhrases: Record<string, string> = {};
    const phraseMod = {
      _polyglot: null,
      init(phrases: Record<string, string>) {
        initializedPhrases = phrases;
      },
    };

    const res = await installPhraseHook({
      modules: makeModules({ PHRASE: phraseMod }),
      repo,
      diag,
      editor,
    });
    expect(res.status).toBe('ok');

    phraseMod.init({ 'home.btn': 'ホーム', 'other.key': 'その他' });
    expect(initializedPhrases['home.btn']).toBe('主页');
    expect(initializedPhrases['other.key']).toBe('その他');
  });

  it('installs text hook with typewriter frame protection', async () => {
    const repo = createMockRepo();
    const diag = new DiagnosticsStore();
    const editor = new StoryEditorStore();
    const receivedType: string[] = [];
    const renderedStatic: string[] = [];

    class FakeText {
      _text = '';
      typeText(t: string) {
        receivedType.push(t);
      }
      updateText() {
        renderedStatic.push(this._text);
      }
    }

    const res = await installTextHook({
      modules: makeModules({ AOBA: { Text: FakeText } }),
      repo,
      diag,
      editor,
    });
    expect(res.status).toBe('ok');

    const inst = new FakeText();
    inst.typeText('頑張ろう！');
    expect(receivedType[0]).toBe('加油！');

    inst._text = '昇格ライン';
    inst.updateText();
    expect(renderedStatic[0]).toBe('升格分数线');

    inst._text = '灯織';
    inst.updateText();
    expect(renderedStatic[1]).toBe('灯织');

    inst.typeText('まだ翻訳されていない台詞です');
    expect(editor.getUntranslatedVoiceCount()).toBe(1);
  });

  it('installs font hook with preload links, 400/700 @font-face rules, and triggers font-ready text redraw', async () => {
    const repo = createMockRepo();
    const diag = new DiagnosticsStore();
    const editor = new StoryEditorStore();

    const appended: Array<Record<string, unknown>> = [];
    const byId = new Map<string, Record<string, unknown>>();
    const loadedQueries: string[] = [];
    const listeners = new Map<string, Array<() => void>>();

    const fakeGameStyle = {
      id: '',
      textContent: '@font-face { font-family: "UDKakugoSmallPr6-B"; src: url("/assets/fonts/primula-UDKakugo_SmallPr6-B-1.woff2"); }',
      removed: false,
      remove() {
        this.removed = true;
      },
    };
    const fakeDoc = {
      head: {
        appendChild: (el: Record<string, unknown>) => {
          appended.push(el);
          if (typeof el.id === 'string' && el.id) byId.set(el.id, el);
          return el;
        },
        querySelectorAll: (sel: string) => (sel === 'style' ? [fakeGameStyle] : []),
      },
      getElementById: (id: string) => byId.get(id) ?? null,
      createElement: (tag: string) => {
        const el: Record<string, unknown> = {
          tagName: tag.toUpperCase(),
          remove: () => {
            if (typeof el.id === 'string') byId.delete(el.id);
          },
        };
        return el;
      },
      fonts: {
        load: (query: string) => {
          loadedQueries.push(query);
          return Promise.resolve([]);
        },
      },
    };
    const fakeWin = {
      devicePixelRatio: 1.5,
      addEventListener: (ev: string, fn: () => void) => {
        const list = listeners.get(ev) ?? [];
        list.push(fn);
        listeners.set(ev, list);
      },
      dispatchEvent: (ev: { type: string }) => {
        for (const fn of listeners.get(ev.type) ?? []) fn();
        return true;
      },
    };

    const origDoc = (globalThis as Record<string, unknown>).document;
    const origWin = (globalThis as Record<string, unknown>).window;
    const origCustomEvent = (globalThis as Record<string, unknown>).CustomEvent;
    (globalThis as Record<string, unknown>).document = fakeDoc;
    (globalThis as Record<string, unknown>).window = fakeWin;
    (globalThis as Record<string, unknown>).CustomEvent = class {
      constructor(public type: string) {}
    };

    try {
      let updateCalls = 0;
      class FakeText {
        _text = '昇格ライン';
        dirty = false;
        updateText() {
          updateCalls += 1;
        }
      }

      await installTextHook({
        modules: makeModules({ AOBA: { Text: FakeText } }),
        repo,
        diag,
        editor,
      });

      const label = new FakeText();
      label.updateText();
      expect(updateCalls).toBe(1);

      const fontRes = await installFontHook({
        modules: makeModules(),
        repo,
        diag,
        editor,
      });
      expect(fontRes.status).toBe('ok');
      expect(fontRes.detail).toBe('heiti+yuanti');

      // Wait microtasks for Promise.allSettled(document.fonts.load)
      await new Promise((r) => setTimeout(r, 10));

      const styleEl = byId.get('sczh-font-style');
      expect(fakeGameStyle.removed).toBe(true);
      expect(String(styleEl?.textContent)).toContain('font-family: "UDKakugoSmallPr6-B"');
      expect(String(styleEl?.textContent)).toContain('font-weight: 400');
      expect(String(styleEl?.textContent)).toContain('font-weight: 700');
      expect(String(styleEl?.textContent)).toContain('data/font/heiti.woff2?v=h_fnt1');
      expect(String(styleEl?.textContent)).toContain('data/font/yuanti.woff2?v=h_fnt2');
      expect(String(styleEl?.textContent)).toContain('cdn.jsdelivr.net/gh/Yiyiko/ShinyColors-zh@gh-pages/data/font/heiti.woff2?v=h_fnt1');
      expect(byId.get('sczh-font-preload-heiti')?.rel).toBe('preload');
      expect(byId.get('sczh-font-preload-yuanti')?.rel).toBe('preload');
      expect(loadedQueries.length).toBe(8);
      expect(updateCalls).toBe(2); // Re-rasterized automatically once fonts loaded
    } finally {
      (globalThis as Record<string, unknown>).document = origDoc;
      (globalThis as Record<string, unknown>).window = origWin;
      (globalThis as Record<string, unknown>).CustomEvent = origCustomEvent;
    }
  });

  it('rebuilds <style> with rotated fallback mirror and cache-buster when initial font load fails', async () => {
    vi.useFakeTimers();
    const repo = createMockRepo();
    const diag = new DiagnosticsStore();
    const editor = new StoryEditorStore();
    const byId = new Map<string, Record<string, unknown>>();
    const styleSnapshots: string[] = [];
    let attemptRound = 0;
    let loadCalls = 0;

    const fakeHead = {
      querySelectorAll: () => [],
      appendChild: (el: Record<string, unknown>) => {
        if (typeof el.id === 'string') byId.set(el.id, el);
        if (el.id === 'sczh-font-style') {
          styleSnapshots.push(String(el.textContent ?? ''));
        }
        return el;
      },
    };
    const fakeDoc = {
      head: fakeHead,
      documentElement: fakeHead,
      getElementById: (id: string) => byId.get(id) ?? null,
      createElement: (tag: string) => {
        const el: Record<string, unknown> = {
          tagName: tag.toUpperCase(),
          remove: () => {
            if (typeof el.id === 'string') byId.delete(el.id);
          },
        };
        return el;
      },
      fonts: {
        load: () => {
          loadCalls += 1;
          if (attemptRound === 0) {
            return Promise.reject(new Error('network glitch'));
          }
          return Promise.resolve([{ status: 'loaded' }]);
        },
      },
    };
    const fakeWin: Record<string, unknown> = {
      addEventListener: () => undefined,
      dispatchEvent: () => true,
    };

    const origDoc = (globalThis as Record<string, unknown>).document;
    const origWin = (globalThis as Record<string, unknown>).window;
    const origCustomEvent = (globalThis as Record<string, unknown>).CustomEvent;
    (globalThis as Record<string, unknown>).document = fakeDoc;
    (globalThis as Record<string, unknown>).window = fakeWin;
    (globalThis as Record<string, unknown>).CustomEvent = class {
      constructor(public type: string) {}
    };

    try {
      const res = await installFontHook({
        modules: makeModules(),
        repo,
        diag,
        editor,
      });
      expect(res.status).toBe('ok');
      expect(styleSnapshots).toHaveLength(1);
      expect(styleSnapshots[0]).not.toContain('&r=1');

      // Let first rejected round settle; __SCZH_FONTS_READY__ must stay unset
      await Promise.resolve();
      await Promise.resolve();
      expect(fakeWin.__SCZH_FONTS_READY__).toBeUndefined();

      // Advance 3s retry timer: style must rebuild with rotated fallback mirror first + &r=1
      attemptRound = 1;
      await vi.advanceTimersByTimeAsync(3_100);
      expect(styleSnapshots).toHaveLength(2);
      expect(styleSnapshots[1]).toContain('&r=1');
      const initialSrcLine = styleSnapshots[0].split('\n').find((l) => l.trim().startsWith('src:')) ?? '';
      const retrySrcLine = styleSnapshots[1].split('\n').find((l) => l.trim().startsWith('src:')) ?? '';
      expect(retrySrcLine).not.toBe(initialSrcLine);
      expect(retrySrcLine).toContain('yiyiko.github.io');
      expect(loadCalls).toBe(16);
      expect(fakeWin.__SCZH_FONTS_READY__).toBe(true);
    } finally {
      vi.useRealTimers();
      (globalThis as Record<string, unknown>).document = origDoc;
      (globalThis as Record<string, unknown>).window = origWin;
      (globalThis as Record<string, unknown>).CustomEvent = origCustomEvent;
    }
  });

  it('installs resource hook and rewrites matched UI image & picture URLs', async () => {
    const repo = createMockRepo();
    const diag = new DiagnosticsStore();
    const editor = new StoryEditorStore();
    const loadedUrls: string[] = [];

    class FakeResource {
      name = '';
      url = '';
      crossOrigin: string | boolean = false;
      _loadElement(_type: string) {
        loadedUrls.push(this.url);
      }
    }

    const webp = {
      isSupportedWebP: () => true,
      toWebPUrl: (p: string) => p.replace(/\.png$/, '.webp'),
    };

    const res = await installResourceHook({
      modules: makeModules({ AOBA: { loaders: { Resource: FakeResource } }, WEBP: webp }),
      repo,
      diag,
      editor,
    });
    expect(res.status).toBe('ok');

    const r1 = new FakeResource();
    r1.name = 'images/ui/album/parts.json_image';
    r1.url = '/assets/abc?v=19';
    r1._loadElement('image');
    expect(loadedUrls[0]).toBe('https://mock.local/data/image/album_parts.webp?v=h_img1');
    expect(r1.crossOrigin).toBe('anonymous');

    const r2 = new FakeResource();
    r2.name = 'images/card/1.jpg';
    r2.url = '/assets/xyz';
    r2._loadElement('image');
    expect(loadedUrls[1]).toBe('https://mock.local/data/picture/card/1.jpg?v=h_pic1');
  });

  it('installs resource hook cleanly even when Resource.prototype is Object.freeze()-ed', async () => {
    const repo = createMockRepo();
    const diag = new DiagnosticsStore();
    const editor = new StoryEditorStore();
    const loadedUrls: string[] = [];

    class FrozenResource {
      name = '';
      url = '';
      crossOrigin: string | boolean = false;
      _loadElement(_type: string) {
        loadedUrls.push(this.url);
      }
    }
    Object.freeze(FrozenResource.prototype);

    class FakeLoader {
      _loadResource(resource: FrozenResource, _dequeue?: unknown) {
        resource._loadElement('image');
      }
    }

    const res = await installResourceHook({
      modules: makeModules({
        AOBA: { loaders: { Resource: FrozenResource, Loader: FakeLoader } },
      }),
      repo,
      diag,
      editor,
    });
    expect(res.status).toBe('ok');
    expect(res.detail).toContain('mode=loader-instance');

    const r = new FrozenResource();
    r.name = 'images/card/1.jpg';
    r.url = '/assets/xyz';
    new FakeLoader()._loadResource(r);
    expect(loadedUrls[0]).toBe('https://mock.local/data/picture/card/1.jpg?v=h_pic1');
    expect(r.crossOrigin).toBe('anonymous');
  });

  it('installs api hook on queue push and translates mission/item/skill/title responses', async () => {
    const repo = createMockRepo();
    const diag = new DiagnosticsStore();
    const editor = new StoryEditorStore();
    const origPush = Array.prototype.push;
    const fakeProto = { push: origPush };

    const res = installApiHook(
      { modules: makeModules(), repo, diag, editor },
      { targetArrayProto: fakeProto },
    );
    expect(res.status).toBe('ok');
    expect(fakeProto.push).not.toBe(origPush);

    const queue: any[] = [];
    let resolvedBody: any = null;
    const item = {
      method: 'get',
      path: 'userMissions',
      options: {},
      resolve: (resp: any) => {
        resolvedBody = resp.body;
      },
    };
    fakeProto.push.call(queue, item);

    // After first API queue item, global Array.prototype.push is immediately restored for V8 60fps perf,
    // while the singleton queue instance keeps its own lightweight push wrapper.
    expect(fakeProto.push).toBe(origPush);
    expect(Object.prototype.hasOwnProperty.call(queue, 'push')).toBe(true);
    expect(diag.getSnapshot().hooks.api.detail).toContain('Array.prototype.push restored');

    await queue[0].resolve({
      body: {
        dailyUserMissions: [
          {
            mission: {
              title: 'フェスをプレイしよう',
              missionReward: { content: { name: 'キーホルダー' } },
            },
          },
        ],
      },
    });

    expect(resolvedBody.dailyUserMissions[0].mission.title).toBe('进行1次Fes');
    expect(resolvedBody.dailyUserMissions[0].mission.missionReward.content.name).toBe('钥匙链');

    // Also test support-skill, ex-skill, and character profile on userSupportIdols/{num}
    let sptBody: any = null;
    const sptItem = {
      method: 'get',
      path: 'userSupportIdols/123',
      options: {},
      resolve: (resp: any) => {
        sptBody = resp.body;
      },
    };
    queue.push(sptItem);
    await queue[1].resolve({
      body: {
        supportSkills: [
          { name: 'ボーカルマスタリーVo', description: 'プロデュース開始時に絆+5' },
        ],
        userSupportIdolProduceExSkills: [
          { produceExSkill: { name: 'Vocal初期値', description: 'Vocal初期値' } },
        ],
        supportIdol: {
          character: { id: '1', name: '櫻木真乃', hobby: '散歩', unit: { name: 'orig' } },
        },
      },
    });
    expect(sptBody.supportSkills[0].name).toBe('Vo精通Vo');
    expect(sptBody.supportSkills[0].description).toBe('培育开始时羁绊+5');
    expect(sptBody.userSupportIdolProduceExSkills[0].produceExSkill.name).toBe('Vo初始值');
    expect(sptBody.supportIdol.character.name).toBe('樱木真乃');
    expect(sptBody.supportIdol.character.hobby).toBe('散步');
    expect(sptBody.supportIdol.character.unit.name).toBe('illumination STARS');

    // Test myPage voice bubbles, speakerName, and producerDesk.messages
    let myPageBody: any = null;
    queue.push({
      method: 'post',
      path: 'myPage',
      options: {},
      resolve: (resp: any) => {
        myPageBody = resp.body;
      },
    });
    await queue[2].resolve({
      body: {
        producerDesk: { messages: ['フェスをプレイしよう'] },
        userHomeDeck: {
          userHomeDeckMembers: [
            {
              character: { firstName: '灯織' },
              mypageComments: [
                { comment: 'こんにちは　世界', speakerName: '灯織' },
                { comment: '未翻訳ボイス', speakerName: '灯織' },
              ],
            },
          ],
        },
      },
    });
    expect(myPageBody.producerDesk.messages[0]).toBe('进行1次Fes');
    expect(myPageBody.userHomeDeck.userHomeDeckMembers[0].character.firstName).toBe('灯织');
    expect(myPageBody.userHomeDeck.userHomeDeckMembers[0].mypageComments[0].comment).toBe('你好\n世界');
    expect(myPageBody.userHomeDeck.userHomeDeckMembers[0].mypageComments[0].speakerName).toBe('灯织');
    expect(editor.getUntranslatedVoiceCount()).toBe(1);
  });

  it('translates 283 Stage (poker/*), nested idol/support/grad skills, searchPopupContents, and jointFes APIs', async () => {
    const repo = createMockRepo();
    const diag = new DiagnosticsStore();
    const editor = new StoryEditorStore();
    const origPush = Array.prototype.push;
    const fakeProto = { push: origPush };
    installApiHook({ modules: makeModules(), repo, diag, editor }, { targetArrayProto: fakeProto });

    const queue: any[] = [];
    const dispatchViaQueue = async (method: string, reqPath: string, body: any) => {
      let out: any = null;
      const item = {
        method,
        path: reqPath,
        options: {},
        resolve: (resp: any) => {
          out = resp.body;
        },
      };
      if (queue.length === 0) fakeProto.push.call(queue, item);
      else queue.push(item);
      await queue[queue.length - 1].resolve({ body });
      return out;
    };

    // 1. 283 Stage poker routes (hands, jokers, achievements, filters, fesDecks, produceDecks, top, PATCH)
    const hands = await dispatchViaQueue('GET', 'poker/pokerHands', {
      pokerHands: [{ name: 'ワンペア' }, { name: 'フラッシュ' }],
    });
    expect(hands.pokerHands.map((h: any) => h.name)).toEqual(['一对', '同花']);

    const jokers = await dispatchViaQueue('GET', 'poker/jokerCards', {
      pokerJokerCards: [{ name: 'センスの芽生え', description: '{pos1}得点時、センス＋4' }],
    });
    expect(jokers.pokerJokerCards[0]).toEqual({
      name: '美感萌芽',
      description: '{pos1}得分时，美感＋4',
    });

    const achievements = await dispatchViaQueue('GET', 'poker/achievements', [
      { conditionType: 'open_count', isAchieved: false, name: 'マイペース', description: 'テクニック＋20' },
    ]);
    expect(achievements[0].name).toBe('我行我素');
    expect(achievements[0].description).toBe('技术＋20');

    const produceFilters = await dispatchViaQueue('GET', 'poker/produceDeckFilters', {
      pokerProduceDeckIdolFilterHands: [{ name: 'ワンペア' }],
      pokerProduceDeckSupportIdolFilterSkills: [{ name: '＋センス' }, { name: 'フォトカード回収' }],
    });
    expect(produceFilters.pokerProduceDeckIdolFilterHands[0].name).toBe('一对');
    expect(produceFilters.pokerProduceDeckSupportIdolFilterSkills.map((s: any) => s.name)).toEqual([
      '＋美感',
      '卡牌回收',
    ]);

    const fesDecks = await dispatchViaQueue('GET', 'poker/fesDecks', {
      pokerCardEnhancements: [
        { name: 'テクニック＋20', description: 'テクニック＋20', pokerCardEnhancementSkills: [{ description: 'テクニック+20' }] },
      ],
      userPokerFesDeckGroups: [{ name: 'グループ1' }],
      userPokerFesDecks: [
        {
          name: 'ユニット1',
          mostAchievedHandName: 'フラッシュ',
          userPokerCardFront: { pokerCardFront: { name: '基本', description: '基本デザイン' } },
          userPokerCardDesign: { pokerCardDesign: { name: '２８３デザイン（青）', description: '最初から所持' } },
          userPokerBlindBackground: { pokerBlindBackground: { name: '初期設定', description: '初期設定の背景' } },
        },
      ],
      userSupportIdols: [
        {
          pokerSupportIdol: {
            name: '＋センスⅢ',
            description: 'チャージ：フラッシュを7回確定する\n確定時、センス＋9',
            pokerSupportIdolPassiveSkills: [{ description: 'テクニック＋3' }],
          },
        },
      ],
    });
    expect(fesDecks.pokerCardEnhancements[0].name).toBe('技术＋20');
    expect(fesDecks.pokerCardEnhancements[0].pokerCardEnhancementSkills[0].description).toBe('技术+20');
    expect(fesDecks.userPokerFesDeckGroups[0].name).toBe('小组1');
    expect(fesDecks.userPokerFesDecks[0].name).toBe('组合1');
    expect(fesDecks.userPokerFesDecks[0].mostAchievedHandName).toBe('同花');
    expect(fesDecks.userPokerFesDecks[0].userPokerCardDesign.pokerCardDesign.name).toBe('283样式（蓝）');
    expect(fesDecks.userSupportIdols[0].pokerSupportIdol.name).toBe('＋美感Ⅲ');
    expect(fesDecks.userSupportIdols[0].pokerSupportIdol.description).toBe(
      '充能：确定7次同花\n确定时，美感＋9',
    );
    expect(fesDecks.userSupportIdols[0].pokerSupportIdol.pokerSupportIdolPassiveSkills[0].description).toBe(
      '技术＋3',
    );

    const produceDecks = await dispatchViaQueue('GET', 'poker/produceDecks?deckNumbers=0', {
      produceDecks: [{ name: 'ユニット1' }],
    });
    expect(produceDecks.produceDecks[0].name).toBe('组合1');

    const patchedDeck = await dispatchViaQueue('PATCH', 'poker/produceDecks/0', {
      userPokerProduceDeck: { name: 'ユニット2' },
    });
    expect(patchedDeck.userPokerProduceDeck.name).toBe('组合2');

    const pokerTop = await dispatchViaQueue('GET', 'poker/top', {
      pokerProduces: [{ gameEvent: { name: '２８３ステージ~2026年12月~' } }],
      userRecoveryItems: [{ recoveryItem: { name: 'キーホルダー' } }],
    });
    expect(pokerTop.pokerProduces[0].gameEvent.name).toBe('283舞台～2026年12月～');
    expect(pokerTop.userRecoveryItems[0].recoveryItem.name).toBe('钥匙链');

    // 2. GET userIdols (root array + pokerIdolSkills)
    const userIdols = await dispatchViaQueue('GET', 'userIdols', [
      {
        pokerIdol: {
          description: '[条件:ワンペアを累計8回確定]ワンペア　テクニック+21',
          pokerIdolSkills: [{ name: 'ワンペアTⅠ', description: '[条件:ワンペアを累計4回確定]ワンペア　テクニック+14' }],
        },
      },
    ]);
    expect(userIdols[0].pokerIdol.description).toBe('[条件:累计确定8次一对]一对　技术+21');
    expect(userIdols[0].pokerIdol.pokerIdolSkills[0].name).toBe('一对TⅠ');

    // 2b. GET userIdols/{num} & v2/userIdols (Produce Idol detail -> 舞台技能)
    const idolDetail = await dispatchViaQueue('GET', 'userIdols/123456789', {
      pokerIdol: {
        pokerIdolSkills: [
          { name: 'スリーカードSⅠ', description: 'スリーカード　センス+1.9' },
          { name: 'スリーカードSⅠ', description: '[条件:スリーカードを累計4回確定]スリーカード　センス+3.8' },
        ],
      },
    });
    expect(idolDetail.pokerIdol.pokerIdolSkills[0].name).toBe('三条SⅠ');
    expect(idolDetail.pokerIdol.pokerIdolSkills[0].description).toBe('三条　美感+1.9');
    expect(idolDetail.pokerIdol.pokerIdolSkills[1].description).toBe('[条件:累计确定4次三条]三条　美感+3.8');

    const v2Idols = await dispatchViaQueue('GET', 'v2/userIdols?limit=50', {
      totalCount: 1,
      userIdols: [
        {
          pokerIdol: {
            pokerIdolSkills: [{ name: 'スリーカードSⅠ', description: 'スリーカード　センス+1.9' }],
          },
        },
      ],
    });
    expect(v2Idols.userIdols[0].pokerIdol.pokerIdolSkills[0].name).toBe('三条SⅠ');
    expect(v2Idols.userIdols[0].pokerIdol.pokerIdolSkills[0].description).toBe('三条　美感+1.9');

    // 3. GET v2/userSupportIdols + GET userSupportIdols/{num} (fightSkill, supportIdolActiveSkill, quickSkills, replaceDescriptions)
    const sptDetail = await dispatchViaQueue('GET', 'userSupportIdols/178504769', {
      supportSkills: [
        {
          name: 'ボーカルマスタリーVo',
          description: 'プロデュース開始時に絆+10',
          replaceDescriptions: [{ description: '一緒にボーカルレッスンをすると集中力＋5' }],
        },
      ],
      supportIdol: {
        fightSkill: {
          name: 'PERFECT確率％UP',
          comment: '発動タームでのライブスキルのPERFECT確率を＋(38,42,46)％',
          skills: [{ skill: { name: 'PERFECT確率％UP', comment: '発動タームでのライブスキルのPERFECT確率を＋38％' } }],
        },
        supportIdolActiveSkill: {
          activeSkills: [{ comment: 'Vocal20％UP' }],
        },
        skillPanels: [
          { quickSkills: { comment: 'Vocal40％UP[コスト:3]' } },
        ],
      },
    });
    expect(sptDetail.supportSkills[0].replaceDescriptions[0].description).toBe('一起参加声乐课时集中力＋5');
    expect(sptDetail.supportIdol.fightSkill.name).toBe('PERFECT概率％UP');
    expect(sptDetail.supportIdol.fightSkill.comment).toBe('发动时的演出技能的PERFECT概率＋(38,42,46)％');
    expect(sptDetail.supportIdol.fightSkill.skills[0].skill.comment).toBe('发动时的演出技能的PERFECT概率＋38％');
    expect(sptDetail.supportIdol.supportIdolActiveSkill.activeSkills[0].comment).toBe('Vo提升20％');
    expect(sptDetail.supportIdol.skillPanels[0].quickSkills.comment).toBe('Vo提升40％[消耗:3]');

    // 4. GET userProduces/skillPanels (unspaced idol name via auto-expanded idolNameMap, plusSkill, growthSkill, limitedSkills, grad-skill)
    const panels = await dispatchViaQueue('GET', 'userProduces/skillPanels', {
      userProduceIdol: {
        skillPanels: [
          {
            concertActiveSkill: {
              comment: '風野灯織のアピール倍率0.3倍UP/デュエット[編成アイドル]',
              plusSkill: { name: 'プラスアピール', comment: '風野灯織のアピール倍率0.5倍UP' },
              growthSkill: { name: 'グローアップアピール', levels: [{ comment: 'Vocal15％UP' }] },
            },
            ability: { comment: 'すべてのアピール値を＋2%UP' },
          },
        ],
      },
      userProduceSupportIdols: [
        { activeSkill: { comment: 'Vocal10％UP' } },
      ],
      userProduceLimitedSkills: [
        { skill: { comment: 'Vocal30％UP' } },
      ],
    });
    expect(panels.userProduceIdol.skillPanels[0].concertActiveSkill.comment).toBe(
      '风野灯织的Appeal倍率0.3倍UP/二重奏[编成偶像]',
    );
    expect(panels.userProduceIdol.skillPanels[0].concertActiveSkill.plusSkill.name).toBe('Plus Appeal');
    expect(panels.userProduceIdol.skillPanels[0].concertActiveSkill.growthSkill.name).toBe('Grow Up Appeal');
    expect(panels.userProduceIdol.skillPanels[0].concertActiveSkill.growthSkill.levels[0].comment).toBe('Vo提升15％');
    expect(panels.userProduceIdol.skillPanels[0].ability.comment).toBe('所有的Appeal值＋2%UP');
    expect(panels.userProduceSupportIdols[0].activeSkill.comment).toBe('Vo提升10％');
    expect(panels.userProduceLimitedSkills[0].skill.comment).toBe('Vo提升30％');

    // 5. GET searchPopupContents (new filter arrays)
    const popup = await dispatchViaQueue('GET', 'searchPopupContents', {
      environmentAptitudes: [{ label: '快晴' }],
      fightSkills: [{ label: 'アピールUP' }],
      musicStyleAptitudes: [{ label: 'キュート' }],
      performanceAptitudes: [{ label: 'ハイペース' }],
      knowHowBookDetails: [{ label: 'ステータス', knowHowBookDetailEffects: [{ label: 'メンタル UP' }] }],
      produceLessonCards: [{ name: 'ダンスアドバイス', description: 'ダンス用のアドバイス' }],
    });
    expect(popup.environmentAptitudes[0].label).toBe('晴朗');
    expect(popup.fightSkills[0].label).toBe('Appeal UP');
    expect(popup.musicStyleAptitudes[0].label).toBe('可爱');
    expect(popup.performanceAptitudes[0].label).toBe('快节奏');
    expect(popup.knowHowBookDetails[0].label).toBe('属性');
    expect(popup.knowHowBookDetails[0].knowHowBookDetailEffects[0].label).toBe('Mental UP');
    expect(popup.produceLessonCards[0]).toEqual({ name: '舞蹈建议', description: '舞蹈用建议' });

    // 6. GET jointFes*, facilities
    const jf = await dispatchViaQueue('GET', 'jointFes', {
      achieveBonuses: [{ title: '衣装解放数' }],
      areas: [{ name: 'エリア1' }],
      serifs: [{ serif: '頑張ろう！' }],
    });
    expect(jf.achieveBonuses[0].title).toBe('服装解锁数');
    expect(jf.areas[0].name).toBe('区域1');
    expect(jf.serifs[0].serif).toBe('加油！');

    const stages = await dispatchViaQueue('GET', 'jointFes/areas/8004801/stages', {
      area: { name: 'エリア1', environmentAptitude: { name: 'くもり' } },
      stages: [{ name: 'ステージ1', desc: '特殊行動なし。', concertBgm: { musicStyleAptitude: { name: 'キュート' }, performanceAptitude: { name: 'スローペース' } } }],
    });
    expect(stages.area.name).toBe('区域1');
    expect(stages.area.environmentAptitude.name).toBe('多云');
    expect(stages.stages[0].name).toBe('舞台1');
    expect(stages.stages[0].desc).toBe('无特殊行动。');

    const fac = await dispatchViaQueue('GET', 'facilities', {
      userFacilities: [
        {
          facility: {
            name: 'ボーカルスタジオ【マッチライブ専用】',
            facilityEffects: [{ comment: '全アイドルのVocal基礎能力を＋20【マッチライブ】' }],
          },
        },
      ],
    });
    expect(fac.userFacilities[0].facility.name).toBe('声乐录音室【Match Live专用】');
    expect(fac.userFacilities[0].facility.facilityEffects[0].comment).toBe(
      '全体偶像的Vocal基础能力＋20【Match Live】',
    );
  });

  it('hedges UI image atlases across mirrors and falls back to official origUrl when all mirrors fail or timeout', async () => {
    const diag = new DiagnosticsStore();
    const editor = new StoryEditorStore();
    const manifestJson = JSON.stringify({
      version: '0.3.40',
      generatedAt: '2026-12-22T00:00:00Z',
      upstreamCommit: 'abcdef12',
      files: {
        'data/etc/image.csv': 'h_img',
        'picture.json': 'h_pic',
        'data/image/album_parts.webp': 'h_img1',
      },
    });
    const repo = new DataRepository({
      cache: new MemoryCache(),
      customSource: null,
      fetcher: async (url: string) => {
        const clean = url.split('/').slice(3).join('/').split('?')[0];
        if (clean.endsWith('manifest.json')) return manifestJson;
        if (clean.endsWith('data/etc/image.csv')) {
          return 'name,url,version\nimages/ui/album/parts.json_image,album_parts.png,19\n';
        }
        if (clean.endsWith('picture.json')) return '[]';
        throw new Error(`404 ${url}`);
      },
    });

    const loadedUrls: string[] = [];
    const loadedCrossOrigins: Array<string | boolean> = [];
    class FakeResource {
      name = '';
      url = '';
      crossOrigin: string | boolean = false;
      _loadElement(_type: string) {
        loadedUrls.push(this.url);
        loadedCrossOrigins.push(this.crossOrigin);
      }
    }

    const webp = {
      isSupportedWebP: () => true,
      toWebPUrl: (p: string) => p.replace(/\.png$/, '.webp'),
    };

    let mode: 'backup-wins' | 'all-timeout' = 'backup-wins';
    class FakeImage {
      crossOrigin = '';
      onload: (() => void) | null = null;
      onerror: (() => void) | null = null;
      set src(url: string) {
        if (mode === 'backup-wins') {
          if (url.includes('yiyiko.github.io')) {
            setTimeout(() => this.onerror?.(), 5);
          } else {
            setTimeout(() => this.onload?.(), 10);
          }
        }
        // In 'all-timeout' mode, never fire onload/onerror so totalTimeoutMs triggers official fallback
      }
    }

    const origImage = (globalThis as Record<string, unknown>).Image;
    (globalThis as Record<string, unknown>).Image = FakeImage;
    try {
      const res = await installResourceHook(
        {
          modules: makeModules({ AOBA: { loaders: { Resource: FakeResource } }, WEBP: webp }),
          repo,
          diag,
          editor,
        },
        { hedgeDelayMs: 15, totalTimeoutMs: 50 },
      );
      expect(res.status).toBe('ok');

      // Case 1: primary mirror fails -> automatically switches to jsDelivr backup mirror
      const r1 = new FakeResource();
      r1.name = 'images/ui/album/parts.json_image';
      r1.url = '/assets/official_album?v=19';
      r1._loadElement('image');
      await new Promise((r) => setTimeout(r, 40));
      expect(loadedUrls[0]).toContain('cdn.jsdelivr.net');
      expect(loadedCrossOrigins[0]).toBe('anonymous');

      // Case 2: all mirrors time out -> falls back to official enza origUrl so UI never disappears
      mode = 'all-timeout';
      const r2 = new FakeResource();
      r2.name = 'images/ui/album/parts.json_image';
      r2.url = '/assets/official_album?v=19';
      r2.crossOrigin = false;
      r2._loadElement('image');
      await new Promise((r) => setTimeout(r, 80));
      expect(loadedUrls[1]).toBe('/assets/official_album?v=19');
      expect(loadedCrossOrigins[1]).toBe(false);
    } finally {
      (globalThis as Record<string, unknown>).Image = origImage;
    }
  });

  it('releases game API resolve promptly (fail-open) when dictionary loading exceeds dispatchTimeoutMs', async () => {
    const hangingRepo = new DataRepository({
      cache: new MemoryCache(),
      customSource: 'https://slow.local/',
      fetcher: () => new Promise<string>(() => {}),
    });
    const diag = new DiagnosticsStore();
    const editor = new StoryEditorStore();
    const fakeProto = { push: Array.prototype.push };

    installApiHook(
      { modules: makeModules(), repo: hangingRepo, diag, editor },
      { targetArrayProto: fakeProto, dispatchTimeoutMs: 40 },
    );

    const queue: any[] = [];
    let resolved = false;
    fakeProto.push.call(queue, {
      method: 'get',
      path: 'poker/pokerHands',
      options: {},
      resolve: () => {
        resolved = true;
      },
    });

    const start = Date.now();
    await queue[0].resolve({ body: { pokerHands: [{ name: 'ワンペア' }] } });
    expect(resolved).toBe(true);
    expect(Date.now() - start).toBeLessThan(200);
    expect(diag.getSnapshot().errors.some((e) => e.message.includes('fail-open'))).toBe(true);
  });

  it('translates G.R.A.D. abilities, S.T.E.P. growths/know-how books, and avoids partial short-circuit & greedy quote bugs', async () => {
    const repo = createMockRepo();
    const diag = new DiagnosticsStore();
    const editor = new StoryEditorStore();
    const fakeProto = { push: Array.prototype.push };

    installApiHook({ modules: makeModules(), repo, diag, editor }, { targetArrayProto: fakeProto });

    const queue: any[] = [];
    const dispatchViaQueue = async (method: string, path: string, body: Record<string, unknown>) => {
      let captured: any = null;
      const item = {
        method,
        path,
        options: {},
        resolve: (res: any) => {
          captured = res.body;
        },
      };
      if (queue.length === 0) fakeProto.push.call(queue, item);
      else queue.push(item);
      await queue[queue.length - 1].resolve({ body });
      return captured;
    };

    // 1. POST userProduceAreas: abilities[] (quoted acquireComment/releaseComment + conditions) + area growths
    const areas = await dispatchViaQueue('POST', 'userProduceAreas', {
      abilities: [
        {
          name: '人気者',
          comment: 'すべてのアピール値を＋5%',
          acquireComment:
            '全ブロックのファン満足度20％以上。「アピールUP（思い出低）」「アピールUP（思い出高）」「人気者」「オールラウンダー◎」を習得',
          releaseComment: '「アピールUP（思い出低）」「アピールUP（思い出高）」を習得',
          produceAbilityAcquireConditionComments: [{ name: 'いずれかのひらめき' }],
        },
      ],
      userProduceAreas: [
        {
          produce: { title: 'W.I.N.G.編' },
          userProduceGrowths: [
            {
              produceGrowth: {
                name: '歌唱力のはばたき',
                ability: { name: '歌唱力のはばたき', comment: 'フェスユニット編成時にVocalボーナスを＋3％' },
              },
            },
          ],
        },
      ],
    });
    expect(areas.abilities[0].name).toBe('人气之星');
    expect(areas.abilities[0].comment).toBe('所有的Appeal值＋5%');
    expect(areas.abilities[0].acquireComment).toBe(
      '全区域的粉丝满足度20％以上。「AppealUP（低回忆值）」「AppealUP（高回忆值）」「人气之星」「全才◎」习得',
    );
    expect(areas.abilities[0].releaseComment).toBe('「AppealUP（低回忆值）」「AppealUP（高回忆值）」习得');
    expect(areas.abilities[0].produceAbilityAcquireConditionComments[0].name).toBe('任意灵感');
    expect(areas.userProduceAreas[0].produce.title).toBe('W.I.N.G.篇');
    expect(areas.userProduceAreas[0].userProduceGrowths[0].produceGrowth.name).toBe('歌唱力之振翼');
    expect(areas.userProduceAreas[0].userProduceGrowths[0].produceGrowth.ability.name).toBe('歌唱力之振翼');
    expect(areas.userProduceAreas[0].userProduceGrowths[0].produceGrowth.ability.comment).toBe(
      '编入Fes队伍时Vocal加成＋3％',
    );

    const commaAcq = await dispatchViaQueue('POST', 'userProduceAreas', {
      abilities: [
        {
          name: '人気者',
          acquireComment: '全ブロックのファン満足度20％以上、「人気者」を習得',
        },
      ],
    });
    expect(commaAcq.abilities[0].acquireComment).toBe('全区域的粉丝满足度20％以上、「人气之星」习得');

    // 2. GET userProduces/growths (including passiveSkill)
    const growths = await dispatchViaQueue('GET', 'userProduces/growths', {
      userProduceGrowths: [
        {
          produceGrowth: {
            name: '歌唱力のはばたき',
            passiveSkill: { comment: 'Vocal20％UP' },
          },
        },
      ],
    });
    expect(growths.userProduceGrowths[0].produceGrowth.name).toBe('歌唱力之振翼');
    expect(growths.userProduceGrowths[0].produceGrowth.passiveSkill.comment).toBe('Vo提升20％');

    // 3. GET userKnowHowBooks & recommend: bare `思い出` must not short-circuit skillMatcher
    const kh = await dispatchViaQueue('GET', 'userKnowHowBooks', {
      individualities: [
        {
          name: 'WING優勝',
          description: 'Vocal＆Dance＆Visual55％UP/思い出ゲージ5％UP[条件:2ターン以前][確率:10%][最大:1回]',
          growth: { name: '歌唱力のはばたき' },
        },
        {
          name: '基礎能力値UP',
          description: 'フェスユニット編成時にすべての基礎能力値＋3%',
        },
      ],
    });
    expect(kh.individualities[0].description).toBe(
      'Vo＆Da＆Vi55％UP/回忆值提升5％[条件:2回合前][概率:10%][最多:1次]',
    );
    expect(kh.individualities[0].growth.name).toBe('歌唱力之振翼');
    expect(kh.individualities[1].description).toBe('编入Fes队伍时所有基础能力值＋3%');

    const rec = await dispatchViaQueue('GET', 'userDecks/54112752/userKnowHowBooks/recommend', {
      userKnowHowBooks: [
        {
          userKnowHowBookIndividualities: [
            { individuality: { name: '人気者', description: 'フェスユニット編成時にすべての基礎能力値＋3%' } },
          ],
        },
      ],
    });
    expect(rec.userKnowHowBooks[0].userKnowHowBookIndividualities[0].individuality.name).toBe('人气之星');
    expect(rec.userKnowHowBooks[0].userKnowHowBookIndividualities[0].individuality.description).toBe(
      '编入Fes队伍时所有基础能力值＋3%',
    );

    // 4. POST produces/actions/endWeek, finish, act, and result (userKnowHowBooks + staff/president comments)
    const endWeek = await dispatchViaQueue('POST', 'produces/actions/endWeek', {
      availableIndividualities: [{ description: 'フェスユニット編成時にすべての基礎能力値＋3%' }],
      userProduceIdol: { activeSkills: [{ comment: 'Vocal15％UP' }] },
      produceStaffSeasonComments: [
        { comment: 'プロデューサーさん、シーズン１が終了しました\n次も頑張っていきましょう～' },
      ],
    });
    expect(endWeek.availableIndividualities[0].description).toBe('编入Fes队伍时所有基础能力值＋3%');
    expect(endWeek.userProduceIdol.activeSkills[0].comment).toBe('Vo提升15％');
    expect(endWeek.produceStaffSeasonComments[0].comment).toBe(
      '制作人，第一季度结束了\n接下来也继续加油吧～',
    );

    const finished = await dispatchViaQueue('POST', 'produces/actions/finish', {
      userProduceIdol: { activeSkills: [{ comment: 'Vocal25％UP' }] },
      producePresidentComments: [
        { comment: 'ご苦労だったな。次回も頑張ってもらうぞ！\n期待しているからな' },
      ],
    });
    expect(finished.userProduceIdol.activeSkills[0].comment).toBe('Vo提升25％');
    expect(finished.producePresidentComments[0].comment).toBe(
      '辛苦你了。下次也要继续加油哦！\n我很期待你的表现',
    );

    const acted = await dispatchViaQueue('POST', 'produces/actions/act', {
      supportSkills: [
        {
          name: 'ボーカルマスタリー',
          description: '一緒にボーカルレッスンをすると集中力＋5',
          replaceDescriptions: [{ description: '一緒にボーカルレッスンをすると集中力＋10' }],
        },
      ],
    });
    expect(acted.supportSkills[0].name).toBe('Vo精通');
    expect(acted.supportSkills[0].description).toBe('一起参加声乐课时集中力＋5');
    expect(acted.supportSkills[0].replaceDescriptions[0].description).toBe('一起参加声乐课时集中力＋10');

    const result = await dispatchViaQueue('POST', 'produces/actions/result', {
      userKnowHowBooks: [
        {
          userKnowHowBookIndividualities: [
            { individuality: { name: '人気者', description: 'すべてのアピール値を＋3%' } },
          ],
        },
      ],
      produceStaffEndingComments: [
        { comment: 'プロデュースお疲れ様でした\nこの後は、フェスへ参加してみましょう！' },
      ],
    });
    expect(result.userKnowHowBooks[0].userKnowHowBookIndividualities[0].individuality.name).toBe('人气之星');
    expect(result.userKnowHowBooks[0].userKnowHowBookIndividualities[0].individuality.description).toBe(
      '所有的Appeal值＋3%',
    );
    expect(result.produceStaffEndingComments[0].comment).toBe(
      '制作人辛苦了\n那么等一下试试参加Fes吧！',
    );

    // 5. GET & POST userProduceAbilities (G.R.A.D. in-produce ability learning screen)
    const gradLearn = await dispatchViaQueue('GET', 'userProduceAbilities', {
      userProduceIdol: {
        abilities: [{ name: 'パーフェクトリィ', comment: 'すべてのアピール値を10%UP' }],
      },
      userProduceAbilities: [
        { ability: { name: 'ロマンチスト', comment: 'すべてのアピール値を＋5%' } },
        { ability: { name: 'メンタリスト', comment: 'すべてのアピール値を＋5%' } },
        { ability: { name: 'スペシャリスト（ボーカル）', comment: 'フェスユニット編成時にVocalボーナスを＋3％' } },
      ],
    });
    expect(gradLearn.userProduceIdol.abilities[0].name).toBe('无暇');
    expect(gradLearn.userProduceAbilities[0].ability.name).toBe('浪漫主义者');
    expect(gradLearn.userProduceAbilities[1].ability.name).toBe('心理大师');
    expect(gradLearn.userProduceAbilities[2].ability.name).toBe('专家（Vocal）');

    const gradLearnPost = await dispatchViaQueue('POST', 'userProduceAbilities', {
      userProduceAbilities: [{ ability: { name: 'ロマンチスト' } }],
    });
    expect(gradLearnPost.userProduceAbilities[0].ability.name).toBe('浪漫主义者');

    // 6. Know-how books with `(G.R.A.D.)` suffixes and quoted `※習得可能アビリティ「...」` descriptions
    const khGrad = await dispatchViaQueue('GET', 'userKnowHowBooks', {
      individualities: [
        { name: 'G.R.A.D.予選', description: 'すべてのアピール値を＋3%' },
        { name: 'G.R.A.D.決勝', description: 'すべてのアピール値を＋5%' },
        { name: 'クイックスタート(G.R.A.D.)', description: 'すべてのアピール値を10%UP' },
        { name: 'スパート(G.R.A.D.)', description: 'すべてのアピール値を30%UP' },
        { name: 'エース（Vocal）(G.R.A.D.)', description: 'フェスユニット編成時にVocalボーナスを＋20%' },
        {
          name: 'パーフェクトリィ(G.R.A.D.)',
          description: 'すべてのアピール値を10%UP　※習得可能アビリティ「パーフェクトリィ」',
        },
        { name: '人気者＋', description: 'すべてのアピール値を＋5%' },
      ],
    });
    expect(khGrad.individualities[0].name).toBe('G.R.A.D.预选');
    expect(khGrad.individualities[1].name).toBe('G.R.A.D.决胜');
    expect(khGrad.individualities[2].name).toBe('快速启动(G.R.A.D.)');
    expect(khGrad.individualities[3].name).toBe('冲刺(G.R.A.D.)');
    expect(khGrad.individualities[4].name).toBe('王牌（Vocal）(G.R.A.D.)');
    expect(khGrad.individualities[5].name).toBe('无暇(G.R.A.D.)');
    expect(khGrad.individualities[5].description).toBe('所有的Appeal值10%UP　※可习得能力「无暇」');
    expect(khGrad.individualities[6].name).toBe('人气之星＋');

    // 7. S.T.E.P. / say "Halo" autoFinish releasedProduceGrowth + inline ライブスキル生成
    const autoFinish = await dispatchViaQueue('POST', 'produces/concerts/autoFinish', {
      releasedProduceGrowth: {
        name: 'エントリーライブ成功',
        ability: { name: 'エントリーライブ', comment: 'すべてのアピール値を＋3%' },
      },
      userProduceIdol: {
        activeSkills: [{ comment: 'Vocal20％UP/ライブスキル生成/交換数UP[1回]' }],
        concertAbilities: [{ name: 'ロマンチスト' }],
      },
    });
    expect(autoFinish.releasedProduceGrowth.name).toBe('入门Live成功');
    expect(autoFinish.releasedProduceGrowth.ability.name).toBe('入门Live');
    expect(autoFinish.userProduceIdol.activeSkills[0].comment).toBe('Vo提升20％/演出技能生成/交换数UP[1次]');
    expect(autoFinish.userProduceIdol.concertAbilities[0].name).toBe('浪漫主义者');

    // 8. Know-how book redraw / history / preset / packing endpoints
    const redrawProduce = await dispatchViaQueue('POST', 'produces/actions/individualitiesRedraw', {
      userKnowHowBooks: [
        {
          userKnowHowBookIndividualities: [
            {
              individuality: {
                name: 'パーフェクトリィ(G.R.A.D.)',
                description: 'すべてのアピール値を10%UP　※習得可能アビリティ「パーフェクトリィ」',
                ability: { name: 'ロマンチスト', comment: 'すべてのアピール値を＋5%' },
              },
            },
          ],
        },
      ],
    });
    expect(redrawProduce.userKnowHowBooks[0].userKnowHowBookIndividualities[0].individuality.name).toBe(
      '无暇(G.R.A.D.)',
    );
    expect(redrawProduce.userKnowHowBooks[0].userKnowHowBookIndividualities[0].individuality.description).toBe(
      '所有的Appeal值10%UP　※可习得能力「无暇」',
    );
    expect(redrawProduce.userKnowHowBooks[0].userKnowHowBookIndividualities[0].individuality.ability.name).toBe(
      '浪漫主义者',
    );

    const redrawShelf = await dispatchViaQueue('POST', 'userKnowHowBooks/actions/redrawIndividuality', {
      userKnowHowBookIndividuality: {
        individuality: { name: '人気者＋', description: 'すべてのアピール値を＋5%' },
      },
    });
    expect(redrawShelf.userKnowHowBookIndividuality.individuality.name).toBe('人气之星＋');
    expect(redrawShelf.userKnowHowBookIndividuality.individuality.description).toBe('所有的Appeal值＋5%');

    const redrawDetail = await dispatchViaQueue(
      'GET',
      'userKnowHowBooks/actions/detailIndividuality?userKnowHowBookIndividualityId=98765',
      {
        userKnowHowBookIndividualityHistories: [
          { individuality: { name: 'クイックスタート(G.R.A.D.)', description: 'すべてのアピール値を10%UP' } },
        ],
      },
    );
    expect(redrawDetail.userKnowHowBookIndividualityHistories[0].individuality.name).toBe('快速启动(G.R.A.D.)');
    expect(redrawDetail.userKnowHowBookIndividualityHistories[0].individuality.description).toBe(
      '所有的Appeal值10%UP',
    );

    const khHistories = await dispatchViaQueue('POST', 'userKnowHowBookHistories', {
      userKnowHowBookHistories: [
        {
          userKnowHowBookHistoryBooks: [
            {
              userKnowHowBook: {
                userKnowHowBookIndividualities: [
                  { individuality: { name: '人気者', description: 'すべてのアピール値を＋3%' } },
                ],
              },
            },
          ],
        },
      ],
    });
    expect(
      khHistories.userKnowHowBookHistories[0].userKnowHowBookHistoryBooks[0].userKnowHowBook
        .userKnowHowBookIndividualities[0].individuality.name,
    ).toBe('人气之星');

    const khPresets = await dispatchViaQueue('GET', 'userKnowHowBookPresets', {
      userKnowHowBookPresets: [
        {
          presetNum: 1,
          userKnowHowBookPresetBooks: [
            {
              userKnowHowBook: {
                userKnowHowBookIndividualities: [
                  { individuality: { name: 'スパート(G.R.A.D.)', description: 'すべてのアピール値を30%UP' } },
                ],
              },
            },
          ],
        },
      ],
    });
    expect(
      khPresets.userKnowHowBookPresets[0].userKnowHowBookPresetBooks[0].userKnowHowBook
        .userKnowHowBookIndividualities[0].individuality.name,
    ).toBe('冲刺(G.R.A.D.)');

    const khPacking = await dispatchViaQueue('GET', 'knowHowBookPackings/12', {
      knowHowBookPacking: {
        knowHowBookPackingIndividualities: [
          { individuality: { name: 'G.R.A.D.決勝', description: 'すべてのアピール値を＋5%' } },
        ],
      },
    });
    expect(khPacking.knowHowBookPacking.knowHowBookPackingIndividualities[0].individuality.name).toBe('G.R.A.D.决胜');
  });

  it('translates 283 Stage event missions across units, idols, and counts using merged mission.csv', async () => {
    const rootDir = process.cwd();
    const upstreamMissionPath = path.join(rootDir, 'data/upstream/etc/mission.csv');
    const upstreamMission = fs.existsSync(upstreamMissionPath)
      ? fs.readFileSync(upstreamMissionPath, 'utf8')
      : [
          'text,trans,type',
          'フェスをプレイしよう,进行1次Fes,text',
          'アルストロメリア,ALSTROEMERIA,unit',
          'ストレイライト,Straylight,unit',
          '期間限定,期间限定,note',
          '【$note】,【$1】,',
          '$produceを$num回クリアしよう,通过$2次$1,',
          'ゲームにログインしよう,登录到游戏,',
        ].join('\n') + '\n';
    const localMission = fs.readFileSync(path.join(rootDir, 'data/local/etc/mission.csv'), 'utf8');
    const mergedMission = mergeCsvRowsByPriority([upstreamMission, localMission], 'text', 'trans') ?? '';
    const localIdolNames = fs.readFileSync(path.join(rootDir, 'data/local/etc/idol-name.csv'), 'utf8');

    const files: Record<string, string> = {
      'manifest.json': JSON.stringify({
        version: '0.3.46',
        generatedAt: '2027-01-02T00:00:00Z',
        upstreamCommit: 'test',
        files: {
          'data/etc/mission.csv': 'h_mis_merged',
          'data/etc/item.csv': 'h_itm',
          'data/etc/idol-name.csv': 'h_idn',
        },
      }),
      'data/etc/mission.csv': mergedMission,
      'data/etc/item.csv': 'text,trans,type\nステージP,舞台P,text\n',
      'data/etc/idol-name.csv': localIdolNames,
    };
    const repo = new DataRepository({
      customSource: 'https://example.test/',
      cache: new MemoryCache(),
      fetcher: async (url) => {
        const key = url.replace('https://example.test/', '').split('?')[0];
        if (!(key in files)) throw new Error(`404 ${key}`);
        return files[key];
      },
    });
    const diag = new DiagnosticsStore();
    const editor = new StoryEditorStore();
    const fakeProto = { push: Array.prototype.push };

    installApiHook({ modules: makeModules(), repo, diag, editor }, { targetArrayProto: fakeProto });

    const queue: any[] = [];
    let captured: any = null;
    const item = {
      method: 'GET',
      path: 'userMissions',
      options: {},
      resolve: (res: any) => {
        captured = res.body;
      },
    };
    fakeProto.push.call(queue, item);
    await queue[0].resolve({
      body: {
        eventUserMissions: [
          {
            userMissions: [
              { mission: { comment: '【２８３ステージ】アルストロメリアの誰か一人をプロデュースして1回クリアしよう' } },
              { mission: { comment: '【２８３ステージ】アルストロメリアの誰か一人をプロデュースして2回クリアしよう' } },
              { mission: { comment: '【２８３ステージ】ストレイライトの誰か一人をプロデュースして1回クリアしよう' } },
              { mission: { comment: '【２８３ステージ】コメティックの誰か一人をプロデュースして2回クリアしよう' } },
              { mission: { comment: '【２８３ステージ】大崎甘奈をプロデュースして1回クリアしよう' } },
              { mission: { comment: '【２８３ステージ】郁田はるきをプロデュースして2回クリアしよう' } },
              { mission: { comment: '【２８３ステージ】２８３ステージを15回プロデュースしよう' } },
              { mission: { comment: '【２８３ステージ】２８３ステージを3回クリアしよう' } },
              { mission: { comment: '【期間限定】ゲームにログインしよう' } },
            ],
          },
        ],
        fesMatchRankingUserMissions: [
          { mission: { comment: 'フェスをプレイしよう' } },
        ],
      },
    });

    const comments = captured.eventUserMissions[0].userMissions.map((u: any) => u.mission.comment);
    expect(comments).toEqual([
      '【283舞台】培育ALSTROEMERIA的任意一人并通关1次吧',
      '【283舞台】培育ALSTROEMERIA的任意一人并通关2次吧',
      '【283舞台】培育Straylight的任意一人并通关1次吧',
      '【283舞台】培育CoMETIK的任意一人并通关2次吧',
      '【283舞台】培育大崎甘奈并通关1次吧',
      '【283舞台】培育郁田阳希并通关2次吧',
      '【283舞台】培育15次283舞台吧',
      '【283舞台】通过3次283舞台',
      '【期间限定】登录到游戏',
    ]);
    expect(captured.fesMatchRankingUserMissions[0].mission.comment).toBe('进行1次Fes');
  });
});
