import { describe, expect, it } from 'vitest';
import { PixiTextMatcher, STORY_TAG_MARKER } from '../src/core/text-matcher';

describe('PIXI text matcher with typewriter protection', () => {
  it('translates typeText and prevents partial frames from being corrupted by commonMap', () => {
    let clock = 1000;
    const matcher = new PixiTextMatcher({
      commonMap: new Map([
        ['今', '错误静态替换'],
        ['ホーム', '主页'],
      ]),
      typeTextMap: new Map([['今日も頑張ろう！', '今天也要加油哦！']]),
      typingTtlMs: 5000,
      now: () => clock,
    });

    // 1. Typewriter starts
    expect(matcher.translateTypeText('今日も頑張ろう！')).toBe('今天也要加油哦！');
    // 2. Partial prefix frame during typing must NOT be replaced by commonMap
    expect(matcher.translateStaticText('今')).toBe('今');
    expect(matcher.translateStaticText('今天也要')).toBe('今天也要');
    // 3. Unrelated static UI text still translates normally
    expect(matcher.translateStaticText('ホーム')).toBe('主页');
    // 4. Story-tagged text must never be re-translated
    expect(matcher.translateStaticText(`${STORY_TAG_MARKER}ホーム`)).toBe(`${STORY_TAG_MARKER}ホーム`);
    // 5. After TTL expires, static dictionary applies again
    clock += 6000;
    expect(matcher.translateStaticText('今')).toBe('错误静态替换');
  });

  it('skips pure numeric counters while keeping ASCII dictionary entries (CV., Landing Point) working', () => {
    const matcher = new PixiTextMatcher({
      commonMap: new Map([['CV.', '配音.']]),
      typeTextMap: new Map([['Landing Point', '着陆点']]),
    });

    expect(matcher.translateStaticText('12,345')).toBe('12,345');
    expect(matcher.translateStaticText('56%')).toBe('56%');
    expect(matcher.translateStaticText('20/20')).toBe('20/20');
    expect(matcher.translateStaticText('CV.')).toBe('配音.');
    expect(matcher.translateStaticText('Landing Point')).toBe('着陆点');
    // Repeated lookup uses cache cleanly
    expect(matcher.translateStaticText('CV.')).toBe('配音.');

    matcher.setDictionaries(new Map([['CV.', 'CV：']]), new Map());
    expect(matcher.translateStaticText('CV.')).toBe('CV：');
  });

  it('never injects newlines from wrapped UI button labels into single-line inline skill texts', () => {
    const matcher = new PixiTextMatcher({
      commonMap: new Map([
        ['ライブスキル\n生成', '演出技能\n生成'],
        ['ライブスキル\n交換数UP', '演出技能\n交换数UP'],
        ['プレリュード\nコレクション', '序曲\n精选'],
        ['Appeal\nUP', 'Appeal\nUP'],
        ['アルファベット\nカード', '字母\n卡牌'],
        ['アルファベットカード', '字母牌'],
      ]),
    });

    // Exact multi-line UI filter buttons keep their intended line break
    expect(matcher.translateStaticText('ライブスキル\n生成')).toBe('演出技能\n生成');
    expect(matcher.translateStaticText('ライブスキル\n交換数UP')).toBe('演出技能\n交换数UP');
    expect(matcher.translateStaticText('アルファベット\nカード')).toBe('字母\n卡牌');

    // Single-line inline texts must NOT inherit `\n` from wrapped button labels
    expect(matcher.translateStaticText('ライブスキル生成')).toBe('演出技能生成');
    expect(matcher.translateStaticText('ライブスキル交換数UP')).toBe('演出技能交换数UP');
    expect(matcher.translateStaticText('プレリュードコレクション')).toBe('序曲精选');
    // ASCII words joined across a collapsed newline get a space
    expect(matcher.translateStaticText('AppealUP')).toBe('Appeal UP');
    // When both single-line and wrapped keys exist, single-line wins for single-line input
    expect(matcher.translateStaticText('アルファベットカード')).toBe('字母牌');
  });
});
