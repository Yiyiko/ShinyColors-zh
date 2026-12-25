import {
  SERIES_META_LIST,
  getSeriesMeta,
  type AnnounceCatalogEntry,
  type DecadeKey,
  type EnrichedGashaRecord,
  type ExtractedCard,
  type GashaModifierFlags,
  type GashaScopeKey,
  type GashaSeriesKey,
} from './types';

export interface UnitInfo {
  id: string;
  name: string;
  cnName: string;
  shortName: string;
  color: string;
}

export interface IdolInfo {
  id: string;
  /** Japanese full name (for matching official announcement text) */
  fullName: string;
  /** Japanese given name (for matching official announcement text) */
  givenName: string;
  /** Simplified Chinese full name (for UI display) */
  cnName: string;
  /** Simplified Chinese short name (for compact calendar/matrix badges) */
  cnShort: string;
  unitId: string;
  color: string;
}

export const UNITS: readonly UnitInfo[] = [
  { id: 'illumination', name: 'イルミネーションスターズ', cnName: 'illumination STARS', shortName: 'illumination STARS', color: '#eab308' },
  { id: 'lantica', name: 'アンティーカ', cnName: 'L\'Antica', shortName: 'L\'Antica', color: '#7c3aed' },
  { id: 'hokura', name: '放課後クライマックスガールズ', cnName: '放课后Climax Girls', shortName: '放课后Climax Girls', color: '#f97316' },
  { id: 'alstroemeria', name: 'アルストロメリア', cnName: 'ALSTROEMERIA', shortName: 'ALSTROEMERIA', color: '#ec4899' },
  { id: 'straylight', name: 'ストレイライト', cnName: 'Straylight', shortName: 'Straylight', color: '#ef4444' },
  { id: 'noctchill', name: 'ノクチル', cnName: 'noctchill', shortName: 'noctchill', color: '#0ea5e9' },
  { id: 'shhis', name: 'シーズ', cnName: 'SHHis', shortName: 'SHHis', color: '#10b981' },
  { id: 'cometik', name: 'コメティック', cnName: 'CoMETIK', shortName: 'CoMETIK', color: '#6366f1' },
  { id: 'staff', name: '283プロ 事務', cnName: '283事务所', shortName: '事务', color: '#64748b' },
];

export const UNIT_MAP: Record<string, UnitInfo> = Object.fromEntries(
  UNITS.map((u) => [u.id, u]),
);

export const IDOLS: readonly IdolInfo[] = [
  { id: '01', fullName: '櫻木真乃', givenName: '真乃', cnName: '樱木真乃', cnShort: '真乃', unitId: 'illumination', color: '#ffbad6' },
  { id: '02', fullName: '風野灯織', givenName: '灯織', cnName: '风野灯织', cnShort: '灯织', unitId: 'illumination', color: '#144384' },
  { id: '03', fullName: '八宮めぐる', givenName: 'めぐる', cnName: '八宫巡', cnShort: '巡', unitId: 'illumination', color: '#ffe012' },
  { id: '04', fullName: '月岡恋鐘', givenName: '恋鐘', cnName: '月冈恋钟', cnShort: '恋钟', unitId: 'lantica', color: '#f84cad' },
  { id: '05', fullName: '田中摩美々', givenName: '摩美々', cnName: '田中摩美美', cnShort: '摩美美', unitId: 'lantica', color: '#a846fb' },
  { id: '06', fullName: '白瀬咲耶', givenName: '咲耶', cnName: '白濑咲耶', cnShort: '咲耶', unitId: 'lantica', color: '#006047' },
  { id: '07', fullName: '三峰結華', givenName: '結華', cnName: '三峰结华', cnShort: '结华', unitId: 'lantica', color: '#3b91c4' },
  { id: '08', fullName: '幽谷霧子', givenName: '霧子', cnName: '幽谷雾子', cnShort: '雾子', unitId: 'lantica', color: '#d9f2ff' },
  { id: '09', fullName: '小宮果穂', givenName: '果穂', cnName: '小宫果穗', cnShort: '果穗', unitId: 'hokura', color: '#e5461c' },
  { id: '10', fullName: '園田智代子', givenName: '智代子', cnName: '园田智代子', cnShort: '智代子', unitId: 'hokura', color: '#f93b90' },
  { id: '11', fullName: '西城樹里', givenName: '樹里', cnName: '西城树里', cnShort: '树里', unitId: 'hokura', color: '#ffc602' },
  { id: '12', fullName: '杜野凛世', givenName: '凛世', cnName: '杜野凛世', cnShort: '凛世', unitId: 'hokura', color: '#89c3eb' },
  { id: '13', fullName: '有栖川夏葉', givenName: '夏葉', cnName: '有栖川夏叶', cnShort: '夏叶', unitId: 'hokura', color: '#90e667' },
  { id: '14', fullName: '大崎甘奈', givenName: '甘奈', cnName: '大崎甘奈', cnShort: '甘奈', unitId: 'alstroemeria', color: '#f54275' },
  { id: '15', fullName: '大崎甜花', givenName: '甜花', cnName: '大崎甜花', cnShort: '甜花', unitId: 'alstroemeria', color: '#e75bec' },
  { id: '16', fullName: '桑山千雪', givenName: '千雪', cnName: '桑山千雪', cnShort: '千雪', unitId: 'alstroemeria', color: '#fbfafa' },
  { id: '17', fullName: '芹沢あさひ', givenName: 'あさひ', cnName: '芹泽朝日', cnShort: '朝日', unitId: 'straylight', color: '#f30100' },
  { id: '18', fullName: '黛冬優子', givenName: '冬優子', cnName: '黛冬优子', cnShort: '冬优子', unitId: 'straylight', color: '#5ce626' },
  { id: '19', fullName: '和泉愛依', givenName: '愛依', cnName: '和泉爱依', cnShort: '爱依', unitId: 'straylight', color: '#ff00ff' },
  { id: '20', fullName: '浅倉透', givenName: '透', cnName: '浅仓透', cnShort: '透', unitId: 'noctchill', color: '#50d0d0' },
  { id: '21', fullName: '樋口円香', givenName: '円香', cnName: '樋口圆香', cnShort: '圆香', unitId: 'noctchill', color: '#be1e3e' },
  { id: '22', fullName: '福丸小糸', givenName: '小糸', cnName: '福丸小糸', cnShort: '小糸', unitId: 'noctchill', color: '#7967c3' },
  { id: '23', fullName: '市川雛菜', givenName: '雛菜', cnName: '市川雏菜', cnShort: '雏菜', unitId: 'noctchill', color: '#ffc639' },
  { id: '24', fullName: '七草にちか', givenName: 'にちか', cnName: '七草日花', cnShort: '日花', unitId: 'shhis', color: '#a5cfb6' },
  { id: '25', fullName: '緋田美琴', givenName: '美琴', cnName: '绯田美琴', cnShort: '美琴', unitId: 'shhis', color: '#760e10' },
  { id: '26', fullName: '斑鳩ルカ', givenName: 'ルカ', cnName: '斑鸠路加', cnShort: '路加', unitId: 'cometik', color: '#24130d' },
  { id: '27', fullName: '鈴木羽那', givenName: '羽那', cnName: '铃木羽那', cnShort: '羽那', unitId: 'cometik', color: '#e0b5d3' },
  { id: '28', fullName: '郁田はるき', givenName: 'はるき', cnName: '郁田阳希', cnShort: '阳希', unitId: 'cometik', color: '#ead7a4' },
  { id: '91', fullName: '七草はづき', givenName: 'はづき', cnName: '七草叶月', cnShort: '叶月', unitId: 'staff', color: '#94a3b8' },
];

export const IDOL_MAP: Record<string, IdolInfo> = Object.fromEntries(
  IDOLS.map((i) => [i.fullName, i]),
);

const NON_GASHA_NOISE_RE =
  /パッケージ\s*販売開始|ガシャメダル\s*販売開始|投票キャンペーン|山分けキャンペーン|開催期間延長|プレゼントキャンペーン|毎日10連ガシャチケットプレゼント|合計\d+連分ガシャが引ける|スタンプ報酬につきまして/;

const PERIOD_RE =
  /(20\d{2})年(\d{1,2})月(\d{1,2})日[^\d]{0,14}(?:\d{1,2}:\d{2})?\s*[～〜~\-－]\s*(?:(20\d{2})年)?(\d{1,2})月(\d{1,2})日/;

// Do NOT exclude particles like は/が/を in the surname/given-name capture (はるき / はづき contain は!)
const CARD_EXTRACT_RE =
  /(?:((?:P|S)-(?:SSR|SR|UR))\s*(?:サポートアイドル|プロデュースアイドル)?\s*)?(【[^】\n]{1,34}】)\s*([^\s・、。,!！\n「」『』（）()0-9]{1,8}(?:\s+[^\s・、。,!！\n「」『』（）()0-9]{1,6})?)/g;

const IDOL_LOOKUP_ORDER = [...IDOLS].sort((a, b) => b.fullName.length - a.fullName.length);

// Extra unambiguous patterns for short names like 透 (avoid matching words like 透明/透過)
function matchesGivenNameSafely(text: string, idol: IdolInfo): boolean {
  if (text.includes(idol.fullName)) return true;
  if (idol.givenName === '透') {
    return /(?:^|[\s・＆&,/／〜～「『【（(、])透(?:$|[\s・＆&,/／〜～」』】）)、スタンプガシャPlusがのとはを])/.test(text);
  }
  return text.includes(idol.givenName);
}

export function jstParts(sec: number): {
  year: number;
  month: number;
  day: number;
  hour: number;
  minute: number;
  dow: number; // 0=Sun..6=Sat
  yearMonth: string;
  dateStr: string;
  decade: DecadeKey;
} {
  const d = new Date((sec + 9 * 3600) * 1000);
  const year = d.getUTCFullYear();
  const month = d.getUTCMonth() + 1;
  const day = d.getUTCDate();
  const hour = d.getUTCHours();
  const minute = d.getUTCMinutes();
  const dow = d.getUTCDay();
  const mm = String(month).padStart(2, '0');
  const dd = String(day).padStart(2, '0');
  const decade: DecadeKey = day <= 10 ? 'early' : day <= 20 ? 'mid' : 'late';
  return {
    year,
    month,
    day,
    hour,
    minute,
    dow,
    yearMonth: `${year}-${mm}`,
    dateStr: `${year}/${mm}/${dd}`,
    decade,
  };
}

export function isGashaNotice(item: AnnounceCatalogEntry): boolean {
  if (item.announceType === 'gasha') {
    return !/開催期間延長|スタンプ報酬につきまして/.test(item.title);
  }
  // Negative lookahead prevents false match on 「メガシャキ」 (contains "ガシャ")
  if (!/ガシャ(?!キ)/.test(item.title)) return false;
  if (NON_GASHA_NOISE_RE.test(item.title)) return false;
  return true;
}

export function detectGashaFlags(title: string): GashaModifierFlags {
  return {
    isPaid: /有償限定|有償/.test(title),
    isRerun: /復刻/.test(title),
    isStepUp: /ステップアップ/.test(title),
    isTicket: /セレチケ|チケット付き|確定ガシャチケット/.test(title),
    isRateUp: /SSR\s*[0-9.]+[%％倍]|SSR確定|P-UR|S-UR/.test(title),
    isCollab: /コラボ/.test(title),
    isLimited: /期間限定|限定入り/.test(title),
    isStamp: /スタンプガシャ/.test(title),
  };
}

export function classifyGashaSeries(title: string, announceType: string): GashaSeriesKey {
  const t = title.trim();
  const isPaid = /有償限定/.test(t);
  const isDerivedPaid =
    isPaid ||
    /確定ステップアップ|有利アイドルピックアップ|おすすめアイドルステップアップ|ユニットセレクト|セレチケ付きステップアップ/.test(
      t,
    );

  if (/HAPPY\s*BIRTHDAY|バースデー/i.test(t)) return 'birthday';
  if (/1日1回.*無料|無料.*(?:10連|ガシャ)/.test(t)) return 'free_pull';
  if (/打ち上げガシャ|LIVE.*開催記念ステップアップガシャ|TOUR.*開催記念ステップアップガシャ/i.test(t)) return 'afterparty';
  if (/コスチュームガシャ|衣装.*ガシャ/.test(t)) return 'costume';
  if (/ささやきボイス/.test(t)) return 'whisper';
  if (/コラボ/.test(t)) return isPaid ? 'paid_step' : 'collab';

  // Flagship Collections
  if (/プレリュードコレクション|プレコレ/.test(t)) {
    return isDerivedPaid ? 'paid_step' : 'prelude';
  }
  if (/キャスティングコレクション|キャスコレ/.test(t)) {
    if (/連動/.test(t)) return 'casting_voice';
    return isDerivedPaid ? 'paid_step' : 'casting';
  }
  if (/トワイライツコレクション|トワコレ/.test(t)) {
    if (/^(?:SSR\s*\d+倍！\s*|復刻\s*)?トワイライツコレクション/.test(t)) return 'twilight';
    return isDerivedPaid ? 'paid_step' : 'mix_fest';
  }
  if (/パラレルコレクション|パラコレ/.test(t)) {
    if (/^(?:復刻\s*)?パラレルコレクション/.test(t)) return 'parallel';
    return isDerivedPaid ? 'paid_step' : 'mix_fest';
  }
  if (/My\s*Songs?\s*Collection|マイソングスコレクション|マイコレ/i.test(t)) {
    if (/^(?:復刻\s*)?(?:My\s*Songs?\s*Collection|マイソングスコレクション)/i.test(t)) {
      return 'my_songs';
    }
    return isDerivedPaid ? 'paid_step' : 'mix_fest';
  }

  if (/REFRAC7IONS/i.test(t)) return isDerivedPaid ? 'paid_step' : 'refrac7ions';
  if (/特別ピンナップ/.test(t)) return isDerivedPaid ? 'paid_step' : 'pinup';
  if (/シャイニーエクスパンション/.test(t)) return isDerivedPaid ? 'paid_step' : 'shiny_exp';
  if (
    /特別アイドルスタンプ|ワーキングスナップ|シャッフリングアクティビティ|シチュエーションドラマ|シャイニーアクト|シャニマスファンタジー|サマーアイドル/.test(
      t,
    )
  ) {
    return isDerivedPaid ? 'paid_step' : 'special_theme';
  }

  if (isDerivedPaid) return 'paid_step';
  if (/復刻/.test(t)) return 'rerun';
  if (/SSR\s*8\.5倍|SSR\s*2倍|前夜祭|後夜祭/.test(t) && announceType === 'campaign') {
    return 'free_pull';
  }
  if (/期間限定|限定入り/.test(t)) return 'limited';
  if (/スタンプガシャ/.test(t)) return 'regular';
  // 2024 H1 regular gashas often omitted スタンプ (e.g. "不確かなビードロ 凛世・はるきガシャ 開催！")
  if (announceType === 'gasha' && /ガシャ\s*開催/.test(t) && !/開催記念ステップアップ|MV付き/.test(t)) {
    return 'regular';
  }
  return 'other';
}

export function extractPeriodFromBody(
  body: string,
  openAtSec: number,
): { endDateStr: string | null; durationDays: number | null } {
  if (!body) return { endDateStr: null, durationDays: null };

  // Prefer explicit `ガシャ開催期間` first, then standalone `開催期間` (skipping ミッション/受け取り/1-day intro dates)
  let m: RegExpExecArray | null = null;
  const gashaHeaderRe = /ガシャ開催期間\s*[:：]?\s*/g;
  let gm: RegExpExecArray | null;
  while ((gm = gashaHeaderRe.exec(body)) !== null) {
    const localMatch = PERIOD_RE.exec(body.slice(gm.index + gm[0].length, gm.index + gm[0].length + 95));
    if (localMatch) {
      m = localMatch;
      break;
    }
  }
  if (!m) {
    const headerRe = /(?:^|[\s。！])開催期間\s*[:：]?\s*/g;
    let hm: RegExpExecArray | null;
    while ((hm = headerRe.exec(body)) !== null) {
      const startIdx = hm.index + hm[0].length;
      const prefix = body.slice(Math.max(0, hm.index - 8), hm.index + 2);
      if (/ミッション|受け取り|受取|交換/.test(prefix)) continue;
      const localMatch = PERIOD_RE.exec(body.slice(startIdx, startIdx + 95));
      if (localMatch) {
        m = localMatch;
        break;
      }
    }
  }
  if (!m) {
    m = PERIOD_RE.exec(body);
  }
  if (!m) return { endDateStr: null, durationDays: null };

  const sy = Number(m[1]);
  const sm = Number(m[2]);
  const sd = Number(m[3]);
  const ey = m[4] ? Number(m[4]) : sy;
  const em = Number(m[5]);
  const ed = Number(m[6]);
  if (!ey || !em || !ed || em > 12 || ed > 31) {
    return { endDateStr: null, durationDays: null };
  }
  const endDateStr = `${ey}/${String(em).padStart(2, '0')}/${String(ed).padStart(2, '0')}`;
  const startUtc = Date.UTC(sy, sm - 1, sd);
  const endUtc = Date.UTC(ey, em - 1, ed);
  let durationDays: number | null = Math.round((endUtc - startUtc) / 86_400_000) + 1;
  if (!Number.isFinite(durationDays) || durationDays < 1 || durationDays > 120) {
    const open = jstParts(openAtSec);
    const oUtc = Date.UTC(open.year, open.month - 1, open.day);
    const alt = Math.round((endUtc - oUtc) / 86_400_000) + 1;
    durationDays = alt >= 1 && alt <= 120 ? alt : null;
  }
  return { endDateStr, durationDays };
}

export function extractThemeTag(title: string): string | null {
  const m1 = title.match(/[～〜]([^～〜]{2,22})[～〜]/);
  if (m1 && !m1[1].includes('【')) return m1[1].trim();
  const m2 = title.match(/『([^』]{2,26})』/);
  if (m2) return m2[1].trim();
  return null;
}

export function extractCardsAndIdols(
  title: string,
  body: string,
  series: GashaSeriesKey,
): { cards: ExtractedCard[]; idols: string[]; units: string[] } {
  const cards: ExtractedCard[] = [];
  const pushCard = (rarity: string, cardTitle: string, idolFull: string) => {
    const normKey = cardTitle.replace(/[\s\u3000]+/g, ' ').trim();
    if (
      !cards.some(
        (c) => c.cardTitle.replace(/[\s\u3000]+/g, ' ').trim() === normKey && c.idol === idolFull,
      )
    ) {
      cards.push({ rarity, cardTitle, idol: idolFull });
    }
  };

  // Focus body search around target idols block when available (avoids boilerplate/rerun lists)
  const searchSlices: string[] = [title];
  if (body) {
    const targetIdx = body.indexOf('対象アイドル');
    const missionIdx = body.indexOf('特別ミッション一覧');
    if (targetIdx >= 0) {
      const end = missionIdx > targetIdx ? Math.min(missionIdx + 20, targetIdx + 520) : targetIdx + 520;
      searchSlices.push(body.slice(targetIdx, end));
    } else if (missionIdx >= 0) {
      searchSlices.push(body.slice(missionIdx, missionIdx + 650));
    }
    searchSlices.push(body.slice(0, 750));
  }

  for (const slice of searchSlices) {
    // Stop once we already extracted featured cards for targeted sections (don't pollute with reruns)
    if (cards.length > 0 && slice === body.slice(0, 750)) break;
    CARD_EXTRACT_RE.lastIndex = 0;
    let m: RegExpExecArray | null;
    while ((m = CARD_EXTRACT_RE.exec(slice)) !== null) {
      const rarity = m[1] || '';
      const cardTitle = m[2];
      const tail = m[3].replace(/\s+/g, '');
      if (cardTitle === '【推しの子】' || cardTitle === '【好評開催中！】') continue;
      const found = IDOL_LOOKUP_ORDER.find(
        (id) => tail.startsWith(id.fullName) || tail.startsWith(id.givenName) || tail.includes(id.fullName),
      );
      if (found) {
        pushCard(rarity, cardTitle, found.fullName);
      }
      if (cards.length >= 6) break;
    }
  }

  const idolSet = new Set<string>(cards.map((c) => c.idol));

  // Fallback idol match from title (and short body intro for My Songs / Twilight)
  if (idolSet.size === 0 && series !== 'free_pull' && series !== 'costume' && series !== 'afterparty' && series !== 'paid_step') {
    const cleanTitle = title.replace(/[\s\u3000]+/g, '');
    for (const idol of IDOL_LOOKUP_ORDER) {
      if (matchesGivenNameSafely(cleanTitle, idol)) {
        idolSet.add(idol.fullName);
      }
    }
  }
  if (idolSet.size === 0 && (series === 'my_songs' || series === 'twilight' || series === 'parallel' || series === 'prelude') && body) {
    const intro = body.slice(0, 260).replace(/[\s\u3000]+/g, '');
    for (const idol of IDOL_LOOKUP_ORDER) {
      if (matchesGivenNameSafely(intro, idol)) {
        idolSet.add(idol.fullName);
      }
    }
  }

  const idols = Array.from(idolSet);
  const unitSet = new Set<string>();
  for (const name of idols) {
    const info = IDOL_MAP[name];
    if (info) unitSet.add(info.unitId);
  }
  return { cards, idols, units: Array.from(unitSet) };
}

export function buildGashaRecords(
  items: readonly AnnounceCatalogEntry[],
  searchTexts: Readonly<Record<string, string>>,
): EnrichedGashaRecord[] {
  const out: EnrichedGashaRecord[] = [];
  for (const item of items) {
    if (!isGashaNotice(item)) continue;
    const series = classifyGashaSeries(item.title, item.announceType);
    const flags = detectGashaFlags(item.title);
    const body = searchTexts[item.id] || item.excerpt || '';
    const jp = jstParts(item.openAt);
    const period = extractPeriodFromBody(body, item.openAt);
    const { cards, idols, units } = extractCardsAndIdols(item.title, body, series);
    const meta = getSeriesMeta(series);

    out.push({
      item,
      series,
      flags,
      isCore: meta.isCore && !flags.isPaid,
      yearMonth: jp.yearMonth,
      year: jp.year,
      month: jp.month,
      day: jp.day,
      decade: jp.decade,
      openDateStr: jp.dateStr,
      endDateStr: period.endDateStr,
      durationDays: period.durationDays,
      cards,
      idols,
      units,
      themeTag: extractThemeTag(item.title),
    });
  }
  return out;
}

export function filterGashaByScope(
  records: readonly EnrichedGashaRecord[],
  scope: GashaScopeKey,
): EnrichedGashaRecord[] {
  if (scope === 'all') return [...records];
  return records.filter((r) => r.isCore);
}

export interface SeriesStatsRow {
  series: GashaSeriesKey;
  rawCount: number;
  distinctReleases: number;
  firstOpenAt: number;
  lastOpenAt: number;
  firstDateStr: string;
  lastDateStr: string;
  avgGapDays: number | null;
  medianGapDays: number | null;
  minGapDays: number | null;
  maxGapDays: number | null;
  daysSinceLast: number;
  status: 'active' | 'slow' | 'dormant' | 'single';
  idolCoverage: number;
  gapPoints: Array<{ id: string; dateStr: string; title: string; gapDays: number; idols: string[] }>;
  decadeCounts: Record<DecadeKey, number>;
  idolCounts: Map<string, { count: number; lastOpenAt: number }>;
  recordsAsc: EnrichedGashaRecord[];
}

export function computeSeriesStats(
  records: readonly EnrichedGashaRecord[],
  series: GashaSeriesKey,
  nowSec = Math.floor(Date.now() / 1000),
): SeriesStatsRow {
  const matched = records
    .filter((r) => r.series === series)
    .sort((a, b) => a.item.openAt - b.item.openAt);

  // Deduplicate same-wave notices within 3 days (e.g. dual announcement posts) for cadence metrics
  const distinct: EnrichedGashaRecord[] = [];
  for (const rec of matched) {
    const prev = distinct[distinct.length - 1];
    if (!prev || rec.item.openAt - prev.item.openAt > 3 * 86_400) {
      distinct.push(rec);
    }
  }

  const gapPoints: SeriesStatsRow['gapPoints'] = [];
  const gaps: number[] = [];
  for (let i = 1; i < distinct.length; i += 1) {
    const gap = Math.round(((distinct[i].item.openAt - distinct[i - 1].item.openAt) / 86_400) * 10) / 10;
    gaps.push(gap);
    gapPoints.push({
      id: distinct[i].item.id,
      dateStr: distinct[i].openDateStr,
      title: distinct[i].item.title,
      gapDays: gap,
      idols: distinct[i].idols,
    });
  }

  const sortedGaps = [...gaps].sort((a, b) => a - b);
  const avgGapDays = gaps.length ? Math.round((gaps.reduce((s, x) => s + x, 0) / gaps.length) * 10) / 10 : null;
  const medianGapDays = sortedGaps.length
    ? sortedGaps[Math.floor(sortedGaps.length / 2)]
    : null;
  const minGapDays = sortedGaps.length ? sortedGaps[0] : null;
  const maxGapDays = sortedGaps.length ? sortedGaps[sortedGaps.length - 1] : null;

  const first = matched[0];
  const last = matched[matched.length - 1];
  const daysSinceLast = last ? Math.max(0, Math.round((nowSec - last.item.openAt) / 86_400)) : 0;

  let status: SeriesStatsRow['status'] = 'single';
  if (last) {
    if (avgGapDays === null) {
      status = daysSinceLast > 90 ? 'dormant' : 'single';
    } else if (daysSinceLast <= Math.max(45, avgGapDays * 1.4)) {
      status = 'active';
    } else if (daysSinceLast <= Math.max(95, avgGapDays * 2.5)) {
      status = 'slow';
    } else {
      status = 'dormant';
    }
  }

  const decadeCounts: Record<DecadeKey, number> = { early: 0, mid: 0, late: 0 };
  const idolCounts = new Map<string, { count: number; lastOpenAt: number }>();
  for (const r of matched) {
    decadeCounts[r.decade] += 1;
    for (const idol of r.idols) {
      const prev = idolCounts.get(idol);
      if (prev) {
        prev.count += 1;
        prev.lastOpenAt = Math.max(prev.lastOpenAt, r.item.openAt);
      } else {
        idolCounts.set(idol, { count: 1, lastOpenAt: r.item.openAt });
      }
    }
  }

  const playableCoverage = IDOLS.slice(0, 28).filter((i) => idolCounts.has(i.fullName)).length;

  return {
    series,
    rawCount: matched.length,
    distinctReleases: distinct.length,
    firstOpenAt: first?.item.openAt ?? 0,
    lastOpenAt: last?.item.openAt ?? 0,
    firstDateStr: first?.openDateStr ?? '-',
    lastDateStr: last?.openDateStr ?? '-',
    avgGapDays,
    medianGapDays,
    minGapDays,
    maxGapDays,
    daysSinceLast,
    status,
    idolCoverage: playableCoverage,
    gapPoints,
    decadeCounts,
    idolCounts,
    recordsAsc: matched,
  };
}

export function computeAllSeriesStats(
  records: readonly EnrichedGashaRecord[],
  nowSec = Math.floor(Date.now() / 1000),
): SeriesStatsRow[] {
  return SERIES_META_LIST.map((m) => computeSeriesStats(records, m.key, nowSec)).filter(
    (s) => s.rawCount > 0,
  );
}

export interface MonthlyBucketRow {
  yearMonth: string; // '2026-12'
  year: number;
  month: number;
  early: EnrichedGashaRecord[];
  mid: EnrichedGashaRecord[];
  late: EnrichedGashaRecord[];
  total: number;
}

export function buildMonthlyBuckets(
  records: readonly EnrichedGashaRecord[],
  sortOrder: 'desc' | 'asc' = 'desc',
): MonthlyBucketRow[] {
  const map = new Map<string, MonthlyBucketRow>();
  for (const r of records) {
    let row = map.get(r.yearMonth);
    if (!row) {
      row = {
        yearMonth: r.yearMonth,
        year: r.year,
        month: r.month,
        early: [],
        mid: [],
        late: [],
        total: 0,
      };
      map.set(r.yearMonth, row);
    }
    row[r.decade].push(r);
    row.total += 1;
  }
  const list = Array.from(map.values()).sort((a, b) =>
    sortOrder === 'desc'
      ? b.yearMonth.localeCompare(a.yearMonth)
      : a.yearMonth.localeCompare(b.yearMonth),
  );
  for (const row of list) {
    row.early.sort((a, b) => a.item.openAt - b.item.openAt);
    row.mid.sort((a, b) => a.item.openAt - b.item.openAt);
    row.late.sort((a, b) => a.item.openAt - b.item.openAt);
  }
  return list;
}

export interface MaintenanceHeatmapData {
  /** rows: 0=Sun..6=Sat (we render Mon..Sun), cols: 0..23 hour JST */
  grid: number[][];
  maxCount: number;
  total: number;
  topSlot: { dow: number; hour: number; count: number } | null;
}

export function computeMaintenanceHeatmap(
  items: readonly AnnounceCatalogEntry[],
): MaintenanceHeatmapData {
  const grid = Array.from({ length: 7 }, () => Array<number>(24).fill(0));
  let maxCount = 0;
  let total = 0;
  let topSlot: MaintenanceHeatmapData['topSlot'] = null;
  for (const it of items) {
    if (it.announceType !== 'maintenance') continue;
    const jp = jstParts(it.openAt);
    grid[jp.dow][jp.hour] += 1;
    total += 1;
    if (grid[jp.dow][jp.hour] > maxCount) {
      maxCount = grid[jp.dow][jp.hour];
      topSlot = { dow: jp.dow, hour: jp.hour, count: maxCount };
    }
  }
  return { grid, maxCount, total, topSlot };
}

export function serializeGashaCsv(records: readonly EnrichedGashaRecord[]): string {
  const esc = (v: unknown) => {
    const s = String(v ?? '');
    return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  const header = [
    'id',
    'openDateJST',
    'yearMonth',
    'decade',
    'endDateJST',
    'durationDays',
    'series',
    'seriesLabel',
    'isCore',
    'isPaid',
    'isRerun',
    'idols',
    'cards',
    'title',
  ];
  const lines = [header.join(',')];
  for (const r of records) {
    const meta = getSeriesMeta(r.series);
    lines.push(
      [
        r.item.id,
        r.openDateStr,
        r.yearMonth,
        r.decade === 'early' ? '上旬' : r.decade === 'mid' ? '中旬' : '下旬',
        r.endDateStr ?? '',
        r.durationDays ?? '',
        r.series,
        meta.shortLabel,
        r.isCore ? '1' : '0',
        r.flags.isPaid ? '1' : '0',
        r.flags.isRerun ? '1' : '0',
        r.idols.map(formatCnIdolName).join(' / '),
        r.cards.map((c) => `${c.rarity}${c.cardTitle}${formatCnIdolName(c.idol)}`).join(' / '),
        r.item.title,
      ]
        .map(esc)
        .join(','),
    );
  }
  return `\uFEFF${lines.join('\n')}\n`;
}

export function formatShortIdolName(fullName: string): string {
  return IDOL_MAP[fullName]?.cnShort ?? IDOL_MAP[fullName]?.givenName ?? fullName;
}

export function formatCnIdolName(fullName: string): string {
  return IDOL_MAP[fullName]?.cnName ?? fullName;
}
