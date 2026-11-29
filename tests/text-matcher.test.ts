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

  it('translates dynamic 283 Stage skill titles, charge descriptions, and appearance rates', () => {
    const matcher = new PixiTextMatcher({
      commonMap: new Map([['フィルムに焼き付く一瞬', '定格胶片的瞬间']]),
    });

    expect(matcher.translateStaticText('+センスIV')).toBe('+感性IV');
    expect(matcher.translateStaticText('＋テクニックIII')).toBe('＋技巧III');
    expect(matcher.translateStaticText('×センスII')).toBe('×感性II');
    expect(matcher.translateStaticText('チャージ：ワンペアを9回確定する')).toBe('充能：确定9次一对');
    expect(matcher.translateStaticText('確定時、センス+12')).toBe('确定时，感性+12');
    expect(
      matcher.translateStaticText('チャージ：ワンペアを9回確定する\n確定時、センス+12'),
    ).toBe('充能：确定9次一对\n确定时，感性+12');
    expect(
      matcher.translateStaticText('チャージ：18回変更する\n発動時、経験250獲得'),
    ).toBe('充能：更换18次\n发动时，获得250经验');
    expect(
      matcher.translateStaticText('チャージ：スリーカードを7回確定する\n発動時、メンタル30回復'),
    ).toBe('充能：确定7次三条\n发动时，恢复30点Mental');
    expect(
      matcher.translateStaticText('自主練時、「フィルムに焼き付く一瞬」の出現率が小アップ'),
    ).toBe('自主练习时，“定格胶片的瞬间”的出现率小UP');
    expect(
      matcher.translateStaticText('自主練時、「未知の心得」の出現率が極小アップ'),
    ).toBe('自主练习时，“未知の心得”的出现率极小UP');
    expect(
      matcher.translateStaticText('[条件:ワンペアを累計5回確定]ワンペア　センス+6.5'),
    ).toBe('[条件:累计确定5次一对]一对　感性+6.5');
    // Unrelated JP text remains untouched
    expect(matcher.translateStaticText('プロデューサーさん、お疲れ様です')).toBe(
      'プロデューサーさん、お疲れ様です',
    );
  });
});
