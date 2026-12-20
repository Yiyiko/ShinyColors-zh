import { describe, expect, it } from 'vitest';
import { MemoryCache, parseKeyValueCsv } from '../src/data';
import { installApiQueueInterceptor, registerApiResponseObserver } from '../src/hooks/api-queue';
import {
  MypageCommentStore,
  classifyMypageVoice,
  compactMypageCommentText,
  deriveCharacterIdFromMypageVoice,
  extractMypageCommentsFromPayload,
  normalizeMypageCommentText,
  pickRicherMypageRecord,
} from '../src/dev/mypage-comment-collector';

describe('Mypage voice bubble passive collector', () => {
  it('classifies all official mypage voice categories and derives character IDs', () => {
    expect(classifyMypageVoice('mypage_001_head_03')).toBe('touch');
    expect(classifyMypageVoice('mypage_091_breast_01')).toBe('touch');
    expect(classifyMypageVoice('mypage_028_belly_02')).toBe('touch');
    expect(classifyMypageVoice('mypage_001_04')).toBe('idol');
    expect(classifyMypageVoice('mypage_091_01')).toBe('idol');
    expect(classifyMypageVoice('mypage_1040010140_1_01')).toBe('card');
    expect(classifyMypageVoice('mypage_1040010140_001')).toBe('cascolle');
    expect(classifyMypageVoice('mypage_casting_voice_001_01')).toBe('casting');
    expect(classifyMypageVoice('mypage_091_birthday_002_0010')).toBe('birthday');
    expect(classifyMypageVoice('mypage_support_idol_talking_2040020170_1_01')).toBe('support');
    expect(classifyMypageVoice('mypage_prelude_voice_001_01')).toBe('prelude');
    expect(classifyMypageVoice('mypage_talking_duo_0200210020010')).toBe('other');

    expect(deriveCharacterIdFromMypageVoice('mypage_091_birthday_002_0010')).toBe('91');
    expect(deriveCharacterIdFromMypageVoice('mypage_1040230120_1_01')).toBe('23');
    expect(deriveCharacterIdFromMypageVoice('mypage_casting_voice_028_05')).toBe('28');
  });

  it('extracts nested mypage voices safely, ignores non-mypage/empty, handles cycles, and merges richer fields', () => {
    const cyclic: Record<string, unknown> = {
      characterId: 91,
      supportIdol: {
        mypageComments: [
          {
            voice: 'mypage_091_birthday_001_0010',
            comment: '真乃ちゃん、お誕生日おめでとうございます！\nケーキ用意しましたよ♪',
          },
          {
            id: '900091000001',
            characterId: '91',
            speakerName: 'はづき',
            voice: 'mypage_091_birthday_001_0010',
            voiceName: '誕生日お祝いボイス（櫻木 真乃　誕生日）',
            voiceType: 'home',
            comment: '真乃ちゃん、お誕生日おめでとうございます！\nケーキ用意しましたよ♪',
            commentType: 'any',
            timePeriod: 'all',
            releasedConditionComment: '櫻木 真乃の誕生日時にホーム画面で再生',
            animation1: 'smile1',
            animation2: 'face_smile',
            lip: 'lip_smile',
          },
          {
            voice: 'mypage_001_04',
            characterId: '1',
            comment: 'アイドルロードのセリフです',
            releasedConditionComment: 'アイドルロードを進行して獲得',
          },
          {
            voice: 'produce_001_01',
            comment: 'non-mypage should be ignored',
          },
          {
            voice: 'mypage_091_02',
            comment: '   ',
          },
        ],
      },
    };
    cyclic.self = cyclic;

    const extracted = extractMypageCommentsFromPayload(cyclic);
    expect(extracted).toHaveLength(2);

    const hazuki = extracted.find((x) => x.voice === 'mypage_091_birthday_001_0010')!;
    expect(hazuki.characterId).toBe('91');
    expect(hazuki.speakerName).toBe('はづき');
    expect(hazuki.category).toBe('birthday');
    expect(hazuki.animation1).toBe('smile1');
    expect(hazuki.lip).toBe('lip_smile');
    expect(hazuki.idolRoad).toBe(false);

    const idolRoad = extracted.find((x) => x.voice === 'mypage_001_04')!;
    expect(idolRoad.idolRoad).toBe(true);
    expect(idolRoad.category).toBe('idol');
  });

  it('persists across reloads and exports only untranslated lines matching exact + compact dedup', async () => {
    const cache = new MemoryCache();
    const store1 = new MypageCommentStore(cache);

    const res1 = store1.ingestPayload('userSupportIdols/12345', {
      voices: [
        {
          characterId: '91',
          speakerName: 'はづき',
          voice: 'mypage_091_01',
          comment: 'お疲れ様です、\nプロデューサーさん！',
        },
        {
          characterId: '91',
          speakerName: 'はづき',
          voice: 'mypage_091_head_01',
          comment: 'きゃっ！？\n急に触らないでください！',
        },
        {
          characterId: '11',
          speakerName: '樹里',
          voice: 'mypage_011_head_01',
          comment: 'は、はあ！？\n急に何してんだよ！',
        },
      ],
    });
    expect(res1.added).toBe(3);
    expect(res1.characterIds).toEqual(['11', '91']);
    await store1.flushPersist();

    // Reload into a fresh store instance sharing the same cache
    const store2 = new MypageCommentStore(cache);
    const hydratedCount = await store2.hydrate();
    expect(hydratedCount).toBe(3);
    expect(store2.getStats().characters).toBe(2);

    // Exact match for mypage_091_01; whitespace-variant compact match for mypage_011_head_01
    const existingExact = new Set([normalizeMypageCommentText('お疲れ様です、\nプロデューサーさん！')]);
    const existingCompact = new Set([
      compactMypageCommentText('お疲れ様です、\nプロデューサーさん！'),
      compactMypageCommentText('は、はあ！？ \n急に何してんだよ！'),
    ]);

    const exported = store2.exportUntranslatedCsv(existingExact, existingCompact);
    expect(exported.totalCaptured).toBe(3);
    expect(exported.uniqueComments).toBe(3);
    expect(exported.alreadyTranslated).toBe(2);
    expect(exported.untranslatedCount).toBe(1);
    expect(exported.csv).toContain('text,trans');
    expect(exported.csv).toContain('きゃっ！？\\n急に触らないでください！,');
    expect(exported.csv).not.toContain('お疲れ様です');
    expect(exported.csv).not.toContain('急に何してんだよ');

    await store2.clear();
    expect(store2.getStats().total).toBe(0);
  });

  it('preserves the JSON schema, raw Japanese and complementary action fields', () => {
    const store = new MypageCommentStore(null);
    const raw = {
      characterId: '091', voice: 'mypage_091_01', comment: ' 原文\n続き ',
      animation1: 'smile1', animation2: 'face_smile', animation3: '', animation4: '', lip: '',
    };
    const [first] = extractMypageCommentsFromPayload(raw);
    const [second] = extractMypageCommentsFromPayload({
      ...raw, animation1: '', animation3: 'move', animation4: 'wait', lip: 'lip_smile',
      releasedConditionComment: 'アイドルロードを進行して獲得',
    });
    const { merged, changed } = pickRicherMypageRecord(first, second);
    expect(changed).toBe(true);
    expect(merged).toMatchObject({ characterId: '91', comment: raw.comment,
      animation1: 'smile1', animation2: 'face_smile', animation3: 'move', animation4: 'wait',
      lip: 'lip_smile', category: 'idol', idolRoad: true });
    store.ingestPayload('detail', raw);
    expect(store.ingestPayload('detail', second).updated).toBe(1);
    expect(store.ingestPayload('detail', second).updated).toBe(0);
    expect(JSON.parse(store.exportJson())).toEqual([merged]);
    expect(Object.keys(merged)).toEqual([
      'animation1', 'animation2', 'animation3', 'animation4', 'characterId', 'comment',
      'commentType', 'id', 'lip', 'releasedConditionComment', 'speakerName', 'timePeriod',
      'voice', 'voiceName', 'voiceType', 'category', 'idolRoad',
    ]);
  });

  it('respects depth, object and entry traversal limits', () => {
    const raw = { voice: 'mypage_091_01', comment: '原文' };
    expect(extractMypageCommentsFromPayload({ a: { b: raw } }, { maxDepth: 1 })).toEqual([]);
    expect(extractMypageCommentsFromPayload([{}, raw], { maxNodes: 2 })).toEqual([]);
    expect(extractMypageCommentsFromPayload([1, 2, 3, raw], { maxEntries: 3 })).toEqual([]);
    expect(extractMypageCommentsFromPayload({ characterId: '001', child: raw })[0].characterId).toBe('91');
  });

  it('keeps optional reference fields without persisting potentially signed URL metadata', () => {
    const [first, second] = extractMypageCommentsFromPayload([
      { voice: 'mypage_talking_duo_0200210020010', comment: '原文', voicePath: '(concatenated string)', mypageConversationGroupId: '102002102' },
      { voice: 'mypage_091_01', comment: '原文', voicePath: 'https://example.invalid/voice?signature=placeholder' },
    ]);
    expect(first).toMatchObject({ voicePath: '(concatenated string)', mypageConversationGroupId: '102002102' });
    expect(second.voicePath).toBeUndefined();
  });

  it('does not overwrite cached captures when a new response arrives during hydration', async () => {
    const cache = new MemoryCache();
    const first = new MypageCommentStore(cache);
    first.ingestPayload('detail', { voice: 'mypage_001_01', comment: '前回' });
    await first.flushPersist();

    const next = new MypageCommentStore(cache);
    const loading = next.hydrate();
    next.ingestPayload('detail', { voice: 'mypage_091_01', comment: '今回' });
    const concurrent = next.hydrate();
    expect(await loading).toBe(2);
    expect(await concurrent).toBe(2);
    await next.flushPersist();
    expect(await new MypageCommentStore(cache).hydrate()).toBe(2);

    // A clear issued while a write is pending must not let that write recreate the cache.
    next.ingestPayload('detail', { voice: 'mypage_028_01', comment: '追加' });
    const writing = next.flushPersist();
    await next.clear();
    await writing;
    expect(await new MypageCommentStore(cache).hydrate()).toBe(0);
  });

  it('compares real CSV-format dictionaries and emits only unique whitespace-equivalent untranslated lines', () => {
    const maps = [parseKeyValueCsv('text,trans\n原文\\nです,译文\n未訳,\n'),
      parseKeyValueCsv('text,trans\n既　訳,已翻\n')];
    const exact = new Set(maps.flatMap((map) => [...map.keys()].map(normalizeMypageCommentText)));
    const compact = new Set([...exact].map(compactMypageCommentText));
    const store = new MypageCommentStore(null);
    store.ingestPayload('detail', ['原文\nです', '既訳', '未訳', '未　訳'].map((comment, i) => ({
      voice: `mypage_091_0${i}`, comment,
    })));
    const result = store.exportUntranslatedCsv(exact, compact);
    expect(result).toMatchObject({ totalCaptured: 4, uniqueComments: 3, alreadyTranslated: 2, untranslatedCount: 1 });
    expect(result.csv).toBe('text,trans\n未訳,\n');
  });
});

describe('shared API queue interceptor', () => {
  const makePage = () => ({ Array: { prototype: { push: Array.prototype.push } } });

  it.each(['main-first', 'admin-first'] as const)('observes original Japanese exactly once (%s)', async (order) => {
    const page = makePage();
    const proto = page.Array.prototype;
    const originalPush = proto.push;
    const store = new MypageCommentStore(null);
    const queue: Array<{ resolve: (response: unknown) => unknown }> = [];
    let originalCalls = 0;
    const item = () => ({
      method: 'GET', path: 'userSupportIdols/123', options: {},
      resolve: (res: unknown) => { originalCalls++; return res; },
    });
    let translations = 0;
    let observations = 0;
    const main = () => installApiQueueInterceptor(page, {
      translator: async (_method, _path, body) => {
        translations++;
        (body as { comment: string }).comment = '中文';
      },
    });
    const admin = () => {
      registerApiResponseObserver(page, () => { throw new Error('isolated observer failure'); });
      registerApiResponseObserver(page, (_method, path, body) => {
        observations++;
        store.ingestPayload(path, body);
      });
      installApiQueueInterceptor(page);
    };
    if (order === 'main-first') { main(); admin(); }
    else admin();
    // In particular, the admin may have captured the queue before main is installed.
    proto.push.call(queue, item());
    const localPush = queue.push;
    expect(proto.push).toBe(originalPush);
    if (order === 'admin-first') expect(main().attached).toBe(true);
    expect(queue.push).toBe(localPush);
    expect(proto.push).toBe(originalPush);
    const response = { body: { voice: 'mypage_091_01', comment: '日本語' } };
    expect(await queue[0].resolve(response)).toBe(response);
    expect(response.body.comment).toBe('中文');
    expect(store.exportAllRecords()[0].comment).toBe('日本語');
    expect([observations, translations, originalCalls]).toEqual([1, 1, 1]);
    expect(main().alreadyInstalled).toBe(true);
  });

  it('works with admin alone, preserving original resolve and push semantics', () => {
    const page = makePage();
    const seen: unknown[] = [];
    registerApiResponseObserver(page, (_method, _path, body) => { seen.push(body); });
    installApiQueueInterceptor(page);
    const queue: unknown[] = [];
    const response = { body: { voice: 'mypage_091_01', comment: '日本語' } };
    const entry = {
      method: 'GET', path: 'detail', options: {},
      resolve(this: unknown, res: unknown) { expect(this).toBe(entry); return res; },
    };
    expect(page.Array.prototype.push.call(queue, entry)).toBe(1);
    expect(entry.resolve(response)).toBe(response);
    expect(seen).toEqual([response.body]);
    expect(response.body.comment).toBe('日本語');
  });
});
