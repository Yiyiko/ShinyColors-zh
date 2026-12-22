import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { compileTemplateCsv, TemplateTextMatcher } from '../src/core/template-matcher';

describe('TemplateTextMatcher (community text,trans,type rules)', () => {
  it('compiles $noun, $percent, $num, $uk, $name placeholders and respects longest-first matching', () => {
    const csv = [
      'text,trans,type',
      'Vocal,Vo,noun',
      'Vocal&Dance,Vo&Da,noun',
      'アピール,Appeal,noun',
      '$noun$percentUP,$1提升$2,',
      'プロデュース開始時に絆$num,培育开始时羁绊$1,',
      '$nameのファン人数を$num人にする,让$1的粉丝数达到$2人,',
      'フェスをプレイしよう,进行1次Fes,text',
    ].join('\n');

    const dict = compileTemplateCsv(csv, {
      nameMap: new Map([
        ['櫻木真乃', '樱木真乃'],
        ['八宮めぐる', '八宫巡'],
      ]),
    });
    const matcher = new TemplateTextMatcher(dict);

    expect(matcher.translate('フェスをプレイしよう')).toBe('进行1次Fes');
    expect(matcher.translate('Vocal&Dance50%UP')).toBe('Vo&Da提升50%');
    expect(matcher.translate('Vocal20%UP')).toBe('Vo提升20%');
    expect(matcher.translate('プロデュース開始時に絆+10')).toBe('培育开始时羁绊+10');
    expect(matcher.translate('八宮めぐるのファン人数を1億人にする')).toBe('让八宫巡的粉丝数达到1亿人');
  });

  it('routes blank-type literal rows to textMap when CSV uses explicit type="exp" (title.csv pattern)', () => {
    const csv = [
      'text,trans,type',
      'W.I.N.G.編,W.I.N.G.篇,',
      'あた,略略略,',
      '5.らくがき青空 (1),5.涂鸦青空 (1),',
      '第$num話,第$1话,exp',
      'シーズン$num,季度$1,exp',
    ].join('\n');

    const dict = compileTemplateCsv(csv);
    expect(dict.expMap.size).toBe(2);
    expect(dict.textMap.get('W.I.N.G.編')).toBe('W.I.N.G.篇');
    expect(dict.textMap.get('5.らくがき青空 (1)')).toBe('5.涂鸦青空 (1)');

    const matcher = new TemplateTextMatcher(dict);
    expect(matcher.translate('W.I.N.G.編')).toBe('W.I.N.G.篇');
    expect(matcher.translate('5.らくがき青空 (1)')).toBe('5.涂鸦青空 (1)');
    expect(matcher.translate('第3話')).toBe('第3话');
    expect(matcher.translate('シーズン2')).toBe('季度2');
    // Short blank-type literal 'あた' must NOT corrupt longer titles via substring regex
    expect(matcher.translate('あたたかい朝')).toBe('あたたかい朝');
    // Second miss hits negative cache and returns identical text
    expect(matcher.translate('あたたかい朝')).toBe('あたたかい朝');
  });

  it('normalizes NFD Japanese dakuten to NFC so game API unit names match NFC dictionary entries', () => {
    const csv = [
      'text,trans,type',
      '放課後クライマックスガールズ,放课后Climax Girls,unit',
      'デュエット[$unit],二重奏[$1],',
    ].join('\n');

    const matcher = new TemplateTextMatcher(compileTemplateCsv(csv));
    // NFD decomposed カ + ゙ (U+30AB U+3099)
    const nfdUnit = '放課後クライマックスカ\u3099ールス\u3099';
    expect(matcher.translate(nfdUnit)).toBe('放课后Climax Girls');
    expect(matcher.translate(`デュエット[${nfdUnit}]`)).toBe('二重奏[放课后Climax Girls]');
  });

  it('translates compound 283 Stage passive skills using data/local/etc/poker.csv', () => {
    const pokerCsv = fs.readFileSync(path.resolve('data/local/etc/poker.csv'), 'utf8');
    const matcher = new TemplateTextMatcher(compileTemplateCsv(pokerCsv));

    expect(
      matcher.translate('ユニットが3種類以上で、確定した役にストレートを含む場合、センス×1.40'),
    ).toBe('组合达到3种以上且确定的牌型包含顺子时，美感×1.40');
    expect(
      matcher.translate('組合が3種類以上で、確定した役にストレートを含む場合、センス×1.40'),
    ).toBe('组合达到3种以上且确定的牌型包含顺子时，美感×1.40');
    expect(
      matcher.translate('Danceが1200以上で、確定した役にスリーカードを含む場合、センス+13'),
    ).toBe('Dance达到1200以上且确定的牌型包含三条时，美感+13');
    expect(
      matcher.translate('Danceが1200以上で、確定した役にスリーカードを含む場合、センス＋21'),
    ).toBe('Dance达到1200以上且确定的牌型包含三条时，美感＋21');
    expect(
      matcher.translate('残り変更回数が2回以下で、確定した役がフラッシュの場合、センス×1.5'),
    ).toBe('剩余变更次数为2次以下且确定的牌型为同花时，美感×1.5');
    expect(
      matcher.translate('ストレイが2人以上の場合、ストレイの人数に応じて、テクニック+12'),
    ).toBe('Straylight达到2人以上时，根据Straylight的人数，技术+12');
    expect(matcher.translate('スリーカードSⅠ')).toBe('三条SⅠ');
    expect(matcher.translate('{pos1}')).toBe('星辰');
    expect(matcher.translate('ダブルカード')).toBe('双点牌');
  });
});
