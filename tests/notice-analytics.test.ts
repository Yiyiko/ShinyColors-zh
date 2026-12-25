import { describe, expect, it } from 'vitest';
import {
  buildGashaRecords,
  buildMonthlyBuckets,
  classifyGashaSeries,
  computeMaintenanceHeatmap,
  computeSeriesStats,
  extractCardsAndIdols,
  extractPeriodFromBody,
  isGashaNotice,
  jstParts,
  serializeGashaCsv,
} from '../notices-site/src/analytics';
import type { AnnounceCatalogEntry } from '../notices-site/src/types';

function makeEntry(
  id: string,
  title: string,
  announceType: string,
  isoJst: string,
): AnnounceCatalogEntry {
  const sec = Math.floor(Date.parse(`${isoJst}+09:00`) / 1000);
  return {
    id,
    title,
    announceType,
    tabs: ['update'],
    openAt: sec,
    updatedAt: sec,
    htmlPath: `announces/items/${id}/index.html`,
  };
}

describe('notices-site gasha series analytics engine', () => {
  it('buckets JST dates into 上旬/中旬/下旬 accurately (e.g. Amana/Tenka BD on Dec 25 JST)', () => {
    expect(jstParts(Date.parse('2026-12-01T00:00:00+09:00') / 1000).decade).toBe('early');
    expect(jstParts(Date.parse('2026-12-10T23:59:00+09:00') / 1000).decade).toBe('early');
    expect(jstParts(Date.parse('2026-12-11T00:00:00+09:00') / 1000).decade).toBe('mid');
    expect(jstParts(Date.parse('2026-12-20T23:59:00+09:00') / 1000).decade).toBe('mid');
    // 2026-12-24 23:00 UTC+8 === 2026-12-25 00:00 JST -> 下旬
    const dec = jstParts(Date.parse('2026-12-24T23:00:00+08:00') / 1000);
    expect(dec.dateStr).toBe('2026/12/25');
    expect(dec.decade).toBe('late');
  });

  it('classifies flagship series including English My Songs Collection, campaign BD/free pulls, and excludes noise', () => {
    expect(classifyGashaSeries('キャスティングコレクション～目が離せないドジっ子編～ 開催！', 'gasha')).toBe('casting');
    expect(classifyGashaSeries('『キャスティングコレクション連動「テーマボイス称号」付きガシャ～天然彼女役～』 開催！', 'gasha')).toBe('casting_voice');
    expect(classifyGashaSeries('プレリュードコレクション 開催！', 'gasha')).toBe('prelude');
    expect(classifyGashaSeries('トワイライツコレクション 開催！', 'gasha')).toBe('twilight');
    expect(classifyGashaSeries('SSR2倍！トワイライツコレクション 開催！', 'gasha')).toBe('twilight');
    expect(classifyGashaSeries('パラレルコレクション 開催！', 'gasha')).toBe('parallel');
    expect(classifyGashaSeries('My Songs Collection 開催！', 'gasha')).toBe('my_songs');
    expect(classifyGashaSeries('有償限定 My Songs Collection ピックアップスタンプガシャ A Side B Side 開催！', 'gasha')).toBe('paid_step');
    expect(classifyGashaSeries('限定入り HAPPY BIRTHDAY 甘奈スタンプガシャ 開催！', 'campaign')).toBe('birthday');
    expect(classifyGashaSeries('ウィンターキャンペーン2026 第3弾 限定入り1日1回10連無料スタンプガシャ 開催！', 'campaign')).toBe('free_pull');
    expect(classifyGashaSeries('不確かなビードロ 凛世・はるきガシャ 開催！', 'gasha')).toBe('regular');
    expect(classifyGashaSeries('期間限定 こころよ、どこまでも 霧子・夏葉スタンプガシャPlus 開催！', 'gasha')).toBe('limited');

    // Noise filtering (including メガシャキ false substring match & BD stamp compensation notice)
    expect(isGashaNotice(makeEntry('1', 'ルカ・甘奈ガシャPU2倍10連パッケージ 販売開始！', 'package', '2024-06-29T15:00:00'))).toBe(false);
    expect(isGashaNotice(makeEntry('2', '夏のガシャアイドル投票キャンペーン 開催！', 'campaign', '2024-06-29T15:00:00'))).toBe(false);
    expect(isGashaNotice(makeEntry('4', '「メガシャキ」×アイドルマスターシャイニーカラーズ コラボキャンペーン', 'campaign', '2024-07-22T10:00:00'))).toBe(false);
    expect(isGashaNotice(makeEntry('5', '6/27以降に開催予定の誕生日を記念したHAPPY BIRTHDAYスタンプガシャのスタンプ報酬につきまして', 'campaign', '2025-07-30T13:00:00'))).toBe(false);
    expect(isGashaNotice(makeEntry('3', '限定入り HAPPY BIRTHDAY 甘奈スタンプガシャ 開催！', 'campaign', '2026-12-25T00:00:00'))).toBe(true);
    // Names containing は (はづき / はるき) must extract cleanly
    const hz = extractCardsAndIdols(
      'キャスティングコレクション～ハロウィンノケモノ編～ 開催！',
      '【束の間ロアー】七草 はづきを2回特訓すると 【探偵は二面相】郁田 はるきが新登場！',
      'casting',
    );
    expect(hz.idols).toEqual(['七草はづき', '郁田はるき']);
  });

  it('extracts featured idols and cards from Casting Collection 対象アイドル block and parses period duration', () => {
    const body = [
      'いつもご利用ありがとうございます。'.repeat(25),
      '開催期間 2026年12月17日 ～ 2027年1月12日 11:59まで（予定）',
      '対象アイドル 【ひめやかに、夜を纏う】櫻木 真乃 【who are u?】市川 雛菜 特別ミッション一覧',
      '【ひめやかに、夜を纏う】櫻木真乃を2回特訓しよう',
    ].join(' ');

    const period = extractPeriodFromBody(body, Date.parse('2026-12-17T15:00:00+09:00') / 1000);
    expect(period.endDateStr).toBe('2027/01/12');
    expect(period.durationDays).toBe(27);

    const extracted = extractCardsAndIdols('キャスティングコレクション～目が離せないドジっ子編～ 開催！', body, 'casting');
    expect(extracted.idols).toEqual(['櫻木真乃', '市川雛菜']);
    expect(extracted.units).toEqual(['illumination', 'noctchill']);
    expect(extracted.cards.map((c) => c.cardTitle)).toEqual(['【ひめやかに、夜を纏う】', '【who are u?】']);
  });

  it('computes 1D series cadence, 2D monthly buckets, maintenance heatmap, and CSV export', () => {
    const items: AnnounceCatalogEntry[] = [
      makeEntry('101', 'プレリュードコレクション 開催！', 'gasha', '2026-01-01T15:00:00'),
      makeEntry('102', 'プレリュードコレクション 開催！', 'gasha', '2026-02-01T15:00:00'),
      makeEntry('103', 'プレリュードコレクション 開催！', 'gasha', '2026-03-01T15:00:00'),
      makeEntry('201', 'メンテナンスのお知らせ', 'maintenance', '2026-12-23T12:00:00'),
    ];
    const texts: Record<string, string> = {
      '101': '開催期間 2026年1月1日 ～ 2026年1月10日 P-SSR【序】櫻木 真乃',
      '102': '開催期間 2026年2月1日 ～ 2026年2月10日 S-SSR【風】風野 灯織',
      '103': '開催期間 2026年3月1日 ～ 2026年3月10日 S-SSR【光】八宮 めぐる',
    };

    const records = buildGashaRecords(items, texts);
    expect(records).toHaveLength(3);

    const stats = computeSeriesStats(records, 'prelude', Date.parse('2026-03-20T00:00:00+09:00') / 1000);
    expect(stats.rawCount).toBe(3);
    expect(stats.idolCoverage).toBe(3);
    expect(stats.avgGapDays).toBe(29.5);
    expect(stats.status).toBe('active');
    expect(stats.decadeCounts).toEqual({ early: 3, mid: 0, late: 0 });

    const buckets = buildMonthlyBuckets(records, 'desc');
    expect(buckets.map((b) => b.yearMonth)).toEqual(['2026-03', '2026-02', '2026-01']);

    const maint = computeMaintenanceHeatmap(items);
    expect(maint.total).toBe(1);
    expect(maint.topSlot).toEqual({ dow: 3, hour: 12, count: 1 }); // Wednesday 12:00 JST

    const csv = serializeGashaCsv(records);
    expect(csv).toContain('prelude,序曲');
    expect(csv).toContain('樱木真乃');
    expect(csv).toContain('八宫巡');

    // Confirm 郁田はるき maps to community-standard 郁田阳希
    const harukiCsv = serializeGashaCsv(
      buildGashaRecords(
        [makeEntry('301', 'My Songs Collection 開催！', 'gasha', '2024-12-13T15:00:00')],
        { '301': '開催期間 2024年12月13日 ～ 2024年12月20日 【流星パレット】郁田 はるき' },
      ),
    );
    expect(harukiCsv).toContain('郁田阳希');

    // Birthday intro contains a 1-day range and uses `ガシャ開催期間` for the real 2-day window
    const bdBody = '2026年12月25日 ～ 2026年12月25日 特別称号獲得ミッションの開催期間 2026年12月25日 ～ 2026年12月26日 ガシャ開催期間 2026年12月25日 0:00 ～ 2026年12月26日 23:59まで（予定）';
    const bdPeriod = extractPeriodFromBody(bdBody, Date.parse('2026-12-25T00:00:00+09:00') / 1000);
    expect(bdPeriod.endDateStr).toBe('2026/12/26');
    expect(bdPeriod.durationDays).toBe(2);

    // Full-width vs half-width spaces in card titles must deduplicate cleanly
    const dupCard = extractCardsAndIdols(
      'REFRAC7IONS～【これが「　」の選択！】八宮 めぐる～',
      'S-SSR【これが「 」の選択！】八宮 めぐるが新登場！',
      'refrac7ions',
    );
    expect(dupCard.cards).toHaveLength(1);
  });
});
