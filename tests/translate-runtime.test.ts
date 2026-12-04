import { describe, expect, it, vi } from 'vitest';
import { MemoryCache } from '../src/data/cache-idb';
import {
  createDefaultMtConfig,
  parseLlmArrayResponse,
  RuntimeTranslator,
  type MtHttpClient,
} from '../src/translate';

describe('Runtime machine translation (custom API + free fallback)', () => {
  it('defaults runtime machine translation to disabled to avoid mobile/low-end stalls', () => {
    const cfg = createDefaultMtConfig();
    expect(cfg.enabled).toBe(false);
    expect(cfg.provider).toBe('free-google');
    expect(cfg.fallbackToFree).toBe(true);
  });

  it('parses raw, fenced, and wrapped JSON array LLM outputs', () => {
    expect(parseLlmArrayResponse('["早上好","你好"]', 2)).toEqual(['早上好', '你好']);
    expect(parseLlmArrayResponse('```json\n["译文1","译文2"]\n```', 2)).toEqual(['译文1', '译文2']);
    expect(parseLlmArrayResponse('结果如下：{"translations":["A","B"]}', 2)).toEqual(['A', 'B']);
  });

  it('calls OpenAI-compatible custom endpoint, caches in IndexedDB/MemoryCache, and skips duplicate calls', async () => {
    const http = vi.fn<MtHttpClient>(async (req) => {
      expect(req.url).toBe('https://api.deepseek.com/v1/chat/completions');
      expect(req.headers?.Authorization).toBe('Bearer sk-test-key');
      return {
        status: 200,
        text: JSON.stringify({
          choices: [{ message: { content: '["早上好，制作人！","出发吧"]' } }],
        }),
      };
    });

    const translator = new RuntimeTranslator({
      cache: new MemoryCache(),
      http,
      config: {
        ...createDefaultMtConfig(),
        enabled: true,
        provider: 'deepseek',
        baseUrl: 'https://api.deepseek.com/v1',
        apiKey: 'sk-test-key',
        model: 'deepseek-chat',
      },
    });

    const items = [
      { id: '1', speaker: '真乃', text: 'おはようございます、プロデューサーさん！' },
      { select: '行くよ' },
    ];

    const first = await translator.translateStory('produce_events/999.json', items);
    expect(first?.fromCache).toBe(false);
    expect(first?.usedFallback).toBe(false);
    expect(first?.texts.get(0)).toBe('早上好，制作人！');
    expect(first?.selects.get(1)).toBe('出发吧');
    expect(http).toHaveBeenCalledTimes(1);

    // Second call hits cache with zero network requests
    const second = await translator.translateStory('produce_events/999.json', items);
    expect(second?.fromCache).toBe(true);
    expect(second?.texts.get(0)).toBe('早上好，制作人！');
    expect(http).toHaveBeenCalledTimes(1);
  });

  it('falls back across clients5 -> gtx -> MyMemory when primary API and Google endpoints return 429', async () => {
    const http = vi.fn<MtHttpClient>(async (req) => {
      if (req.url.includes('generativelanguage.googleapis.com')) {
        return { status: 429, text: 'quota exceeded' };
      }
      if (req.url.includes('clients5.google.com')) {
        return { status: 429, text: 'rate limited' };
      }
      if (req.url.includes('translate.googleapis.com')) {
        return { status: 429, text: 'rate limited' };
      }
      if (req.url.includes('api.mymemory.translated.net')) {
        return {
          status: 200,
          text: JSON.stringify({
            responseData: { translatedText: '[0] 制片人，Toori早上好\n[1] 283 Pro 加油' },
          }),
        };
      }
      throw new Error(`unexpected url ${req.url}`);
    });

    const translator = new RuntimeTranslator({
      cache: new MemoryCache(),
      http,
      config: {
        ...createDefaultMtConfig(),
        enabled: true,
        provider: 'gemini',
        apiKey: 'fake-key',
        model: 'gemini-2.5-flash',
        fallbackToFree: true,
      },
    });

    const res = await translator.translateStory('produce_events/fallback.json', [
      { text: 'プロデューサー、灯織おはよう' },
      { text: '283プロ頑張ろう' },
    ]);
    expect(res?.usedFallback).toBe(true);
    expect(res?.engineLabel).toContain('免费保底');
    // Post-processing fixes 制片人 -> 制作人, Toori -> 灯织, 283 Pro -> 283事务所
    expect(res?.texts.get(0)).toBe('制作人，灯织早上好');
    expect(res?.texts.get(1)).toBe('283事务所 加油');
  });

  it('batch-translates and caches untranslated voice bubbles via clients5 native array', async () => {
    const http = vi.fn<MtHttpClient>(async (req) => {
      expect(req.url).toContain('clients5.google.com');
      return {
        status: 200,
        text: JSON.stringify(['你好制作人', '今天也很开心']),
      };
    });

    const translator = new RuntimeTranslator({
      cache: new MemoryCache(),
      http,
      config: { ...createDefaultMtConfig(), enabled: true },
    });

    const map1 = await translator.translateVoices(['こんにちはプロデューサー', '今日も楽しいね']);
    expect(map1.get('こんにちはプロデューサー')).toBe('你好制作人');
    expect(map1.get('今日も楽しいね')).toBe('今天也很开心');
    expect(http).toHaveBeenCalledTimes(1);

    const map2 = await translator.translateVoices(['こんにちはプロデューサー']);
    expect(map2.get('こんにちはプロデューサー')).toBe('你好制作人');
    expect(http).toHaveBeenCalledTimes(1);
  });

  it('attaches a stable per-session x-opencode-session header for opencode.ai endpoints', async () => {
    const seenSessions: string[] = [];
    const http = vi.fn<MtHttpClient>(async (req) => {
      expect(req.url).toBe('https://opencode.ai/zen/go/v1/chat/completions');
      const sid = req.headers?.['x-opencode-session'];
      expect(typeof sid).toBe('string');
      expect(sid!.length).toBeGreaterThan(8);
      seenSessions.push(sid!);
      return {
        status: 200,
        text: JSON.stringify({ choices: [{ message: { content: '["测试成功"]' } }] }),
      };
    });

    const translator = new RuntimeTranslator({
      cache: new MemoryCache(),
      http,
      config: {
        ...createDefaultMtConfig(),
        enabled: true,
        provider: 'openai-compat',
        baseUrl: 'https://opencode.ai/zen/go/v1/chat/completions',
        apiKey: 'oc-key',
        model: 'deepseek-v4.1-flash',
        fallbackToFree: false,
      },
    });

    const r1 = await translator.testConnection();
    const r2 = await translator.testConnection();
    expect(r1.ok).toBe(true);
    expect(r2.ok).toBe(true);
    expect(seenSessions[0]).toBe(seenSessions[1]);
  });

  it('does not block translateVoices beyond budgetMs and populates cache in background', async () => {
    let resolveHttp!: (res: { status: number; text: string }) => void;
    const http = vi.fn<MtHttpClient>(
      () =>
        new Promise((resolve) => {
          resolveHttp = resolve;
        }),
    );

    const translator = new RuntimeTranslator({
      cache: new MemoryCache(),
      http,
      config: { ...createDefaultMtConfig(), enabled: true },
    });

    const start = Date.now();
    const first = await translator.translateVoices(['遅いレスポンス'], { budgetMs: 30 });
    expect(Date.now() - start).toBeLessThan(200);
    expect(first.size).toBe(0);
    expect(http).toHaveBeenCalledTimes(1);

    // Background translation finishes and caches result
    resolveHttp({ status: 200, text: JSON.stringify(['延迟返回译文']) });
    await new Promise((r) => setTimeout(r, 20));

    // Next visit hits cache instantly with zero extra HTTP calls
    const second = await translator.translateVoices(['遅いレスポンス'], { budgetMs: 30 });
    expect(second.get('遅いレスポンス')).toBe('延迟返回译文');
    expect(http).toHaveBeenCalledTimes(1);
  });

  it('opens free-tier circuit breaker after all 3 channels fail and resets on testConnection success', async () => {
    let clock = 10_000;
    let shouldFail = true;
    const http = vi.fn<MtHttpClient>(async () => {
      if (shouldFail) return { status: 429, text: 'rate limited' };
      return { status: 200, text: JSON.stringify(['测试恢复']) };
    });

    const translator = new RuntimeTranslator({
      cache: new MemoryCache(),
      http,
      config: { ...createDefaultMtConfig(), enabled: true },
      freeCooldownMs: 60_000,
      now: () => clock,
    });

    // First auto voice attempt fails across all 3 tiers and opens circuit breaker
    await expect(translator.translateVoices(['失敗テスト'])).rejects.toThrow();
    expect(translator.isFreeCircuitOpen()).toBe(true);
    const callsAfterFailure = http.mock.calls.length;
    expect(callsAfterFailure).toBe(3);

    // During cooldown, voice calls return immediately with zero network requests
    const skipped = await translator.translateVoices(['次の画面ボイス'], { budgetMs: 100 });
    expect(skipped.size).toBe(0);
    expect(http).toHaveBeenCalledTimes(callsAfterFailure);

    // Explicit testConnection bypasses cooldown and resets breaker on success
    shouldFail = false;
    const probe = await translator.testConnection();
    expect(probe.ok).toBe(true);
    expect(translator.isFreeCircuitOpen()).toBe(false);

    // After advancing past cooldown, normal voice translation works again
    clock += 65_000;
    const recovered = await translator.translateVoices(['次の画面ボイス']);
    expect(recovered.get('次の画面ボイス')).toBe('测试恢复');
  });
});
