export type AnnounceTabKey = 'update' | 'topics' | 'problem' | 'contents';
export type ViewKey = 'timeline' | 'calendar' | 'series' | 'analytics';
export type DecadeKey = 'early' | 'mid' | 'late';
export type CalendarLayoutKey = 'month' | 'swimlane';
export type GashaScopeKey = 'core' | 'all';

export interface AnnounceCatalogEntry {
  id: string;
  title: string;
  announceType: string;
  tabs: AnnounceTabKey[];
  openAt: number;
  updatedAt: number;
  displayLabelEndAt?: number;
  shouldShowUpdateLabel?: boolean;
  hasThumbnail?: boolean;
  isPickup?: boolean;
  isContent?: boolean;
  hash?: string;
  folderPath?: string;
  htmlPath: string;
  listBannerPath?: string;
  pickupBannerPath?: string;
  contentBannerPath?: string;
  excerpt?: string;
  archivedAt?: string;
}

export interface AnnounceCatalogResponse {
  ok: boolean;
  version: number;
  updatedAt: string;
  totalCount: number;
  items: AnnounceCatalogEntry[];
}

export interface AnnounceSearchIndexResponse {
  ok: boolean;
  version: number;
  updatedAt: string;
  count: number;
  texts: Record<string, string>;
}

export interface NoticeSyncSummary {
  mode: 'incremental' | 'full';
  discoveredTotal: number;
  archivedNotices: number;
  updatedNotices: number;
  skippedNotices: number;
  uploadedBanners: number;
  uploadedInlineImages: number;
  upsertedCatalog: number;
  failedNotices: number;
}

export interface NoticeSyncPong {
  pongId: string;
  ready: boolean;
  busy: boolean;
  hasToken: boolean;
  gatewayUrl: string;
  adminVersion: string;
  ts: number;
}

export interface NoticeSyncProgressState {
  requestId: string;
  status: 'running' | 'done' | 'aborted' | 'error';
  mode: 'incremental' | 'full';
  pct: number;
  label: string;
  summary?: NoticeSyncSummary;
  logs: Array<{ time: string; level: string; text: string }>;
  error?: string;
  ts: number;
}

export type GashaSeriesKey =
  | 'casting'
  | 'prelude'
  | 'twilight'
  | 'parallel'
  | 'my_songs'
  | 'refrac7ions'
  | 'pinup'
  | 'special_theme'
  | 'shiny_exp'
  | 'limited'
  | 'regular'
  | 'collab'
  | 'birthday'
  | 'free_pull'
  | 'mix_fest'
  | 'whisper'
  | 'afterparty'
  | 'costume'
  | 'casting_voice'
  | 'rerun'
  | 'paid_step'
  | 'other';

export interface SeriesMeta {
  key: GashaSeriesKey;
  /** Chinese UI full name */
  label: string;
  /** Japanese official name for reference */
  jpName: string;
  /** Compact Chinese badge label */
  shortLabel: string;
  subLabel: string;
  description: string;
  tier: 'flagship' | 'featured' | 'campaign' | 'sub';
  isCore: boolean;
  color: string;
  bg: string;
  border: string;
  textColor: string;
  order: number;
}

export interface GashaModifierFlags {
  isPaid: boolean;
  isRerun: boolean;
  isStepUp: boolean;
  isTicket: boolean;
  isRateUp: boolean;
  isCollab: boolean;
  isLimited: boolean;
  isStamp: boolean;
}

export interface ExtractedCard {
  rarity: string;
  cardTitle: string;
  idol: string;
}

export interface EnrichedGashaRecord {
  item: AnnounceCatalogEntry;
  series: GashaSeriesKey;
  flags: GashaModifierFlags;
  isCore: boolean;
  yearMonth: string; // e.g. '2026-12'
  year: number;
  month: number;
  day: number;
  decade: DecadeKey;
  openDateStr: string; // '2026/12/25'
  endDateStr: string | null; // '2027/01/12'
  durationDays: number | null;
  cards: ExtractedCard[];
  idols: string[];
  units: string[];
  themeTag: string | null;
}

export const DEFAULT_GATEWAY_URL = 'https://assets.283-studio.org';
export const NOTICE_SYNC_CHANNEL = 'sczh-notice-sync-v1';

export const TAB_META: ReadonlyArray<{
  key: AnnounceTabKey | 'all';
  label: string;
  subLabel: string;
}> = [
  { key: 'all', label: '全部公告', subLabel: 'すべてのお知らせ' },
  { key: 'topics', label: '热门主题', subLabel: 'トピックス' },
  { key: 'problem', label: '维护·问题', subLabel: 'メンテナンス・不具合' },
  { key: 'contents', label: '内容信息', subLabel: 'コンテンツ情報' },
];

export const DECADE_META: ReadonlyArray<{
  key: DecadeKey;
  label: string;
  range: string;
  shortLabel: string;
}> = [
  { key: 'early', label: '上旬', range: '1–10日', shortLabel: '上' },
  { key: 'mid', label: '中旬', range: '11–20日', shortLabel: '中' },
  { key: 'late', label: '下旬', range: '21–月末', shortLabel: '下' },
];

export const ANNOUNCE_TYPE_META: Record<
  string,
  { label: string; color: string; bg: string; border: string }
> = {
  campaign: { label: '大型活动', color: '#0369a1', bg: '#e0f2fe', border: '#7dd3fc' },
  gasha: { label: '卡池', color: '#c2410c', bg: '#ffedd5', border: '#fdba74' },
  event: { label: '活动', color: '#0f766e', bg: '#ccfbf1', border: '#5eead4' },
  event_notice: { label: '活动预告', color: '#0e7490', bg: '#cffafe', border: '#67e8f9' },
  update: { label: '更新', color: '#15803d', bg: '#dcfce7', border: '#86efac' },
  maintenance: { label: '维护', color: '#7e22ce', bg: '#f3e8ff', border: '#d8b4fe' },
  problem: { label: '问题', color: '#be123c', bg: '#ffe4e6', border: '#fda4af' },
  ticket: { label: '券', color: '#a16207', bg: '#fef9c3', border: '#fde047' },
  ticket_v2: { label: '券', color: '#a16207', bg: '#fef9c3', border: '#fde047' },
  song_info: { label: '乐曲信息', color: '#be185d', bg: '#fce7f3', border: '#f9a8d4' },
  package: { label: '礼包', color: '#4338ca', bg: '#e0e7ff', border: '#a5b4fc' },
  information: { label: '通知', color: '#475569', bg: '#f1f5f9', border: '#cbd5e1' },
};

export const SERIES_META_LIST: readonly SeriesMeta[] = [
  {
    key: 'casting',
    label: '选角系列（キャスコレ）',
    jpName: 'キャスティングコレクション',
    shortLabel: '选角',
    subLabel: '演技/台本限定',
    description: '聚焦偶像出演戏剧/角色扮演的限定系列（特训解锁剧本与专属主页语音）。',
    tier: 'flagship',
    isCore: true,
    color: '#db2777',
    bg: '#fdf2f8',
    border: '#f9a8d4',
    textColor: '#9d174d',
    order: 1,
  },
  {
    key: 'prelude',
    label: '前奏系列（プレコレ）',
    jpName: 'プレリュードコレクション',
    shortLabel: '前奏',
    subLabel: '幼年/过去篇',
    description: '描绘偶像过往与幼年时期的月度限定系列。',
    tier: 'flagship',
    isCore: true,
    color: '#7c3aed',
    bg: '#f5f3ff',
    border: '#c4b5fd',
    textColor: '#5b21b6',
    order: 2,
  },
  {
    key: 'twilight',
    label: '黄昏系列（トワコレ）',
    jpName: 'トワイライツコレクション',
    shortLabel: '黄昏',
    subLabel: '最高阶限定',
    description: '拥有强力技能与特殊演出的最高阶限定系列（无法使用普通特训羽月）。',
    tier: 'flagship',
    isCore: true,
    color: '#d97706',
    bg: '#fffbeb',
    border: '#fcd34d',
    textColor: '#92400e',
    order: 3,
  },
  {
    key: 'parallel',
    label: '平行系列（パラコレ）',
    jpName: 'パラレルコレクション',
    shortLabel: '平行',
    subLabel: 'IF/未来篇限定',
    description: '描绘偶像平行世界线与未来姿态的限定系列。',
    tier: 'flagship',
    isCore: true,
    color: '#0891b2',
    bg: '#ecfeff',
    border: '#67e8f9',
    textColor: '#155e75',
    order: 4,
  },
  {
    key: 'my_songs',
    label: '单曲系列（マイコレ）',
    jpName: 'My Songs Collection',
    shortLabel: '单曲',
    subLabel: 'Solo MV限定',
    description: '附带偶像个人曲 MV 与异色 ver. 解锁的限定系列。',
    tier: 'flagship',
    isCore: true,
    color: '#059669',
    bg: '#ecfdf5',
    border: '#6ee7b7',
    textColor: '#065f46',
    order: 5,
  },
  {
    key: 'refrac7ions',
    label: 'REFRAC7IONS 特别卡池',
    jpName: 'REFRAC7IONS',
    shortLabel: 'REFRAC7IONS',
    subLabel: '企划联动限定',
    description: 'REFRAC7IONS 企划联动的特别偶像印花卡池。',
    tier: 'featured',
    isCore: true,
    color: '#2563eb',
    bg: '#eff6ff',
    border: '#93c5fd',
    textColor: '#1e40af',
    order: 6,
  },
  {
    key: 'pinup',
    label: '特别画幅（ピンナップ）',
    jpName: '特別ピンナップアイドル',
    shortLabel: '特别画幅',
    subLabel: '单卡特别版',
    description: '季节或主题单卡ピックアップ的特别画幅印花卡池。',
    tier: 'featured',
    isCore: true,
    color: '#e11d48',
    bg: '#fff1f2',
    border: '#fda4af',
    textColor: '#9f1239',
    order: 7,
  },
  {
    key: 'special_theme',
    label: '特别企划·主题',
    jpName: '特別アイドル / 企画テーマ',
    shortLabel: '特别企划',
    subLabel: '剧场/投票企划',
    description: '含工作抓拍、换位企划、情景短剧、Shiny Act、奇幻主题、夏日偶像等特别卡池。',
    tier: 'featured',
    isCore: true,
    color: '#4f46e5',
    bg: '#eef2ff',
    border: '#a5b4fc',
    textColor: '#3730a3',
    order: 8,
  },
  {
    key: 'shiny_exp',
    label: '闪耀扩展',
    jpName: 'シャイニーエクスパンション',
    shortLabel: '闪耀扩展',
    subLabel: 'SE 冠名限定',
    description: '冠名「〜シャイニーエクスパンション〜」的期间限定印花卡池。',
    tier: 'featured',
    isCore: true,
    color: '#0d9488',
    bg: '#f0fdfa',
    border: '#5eead4',
    textColor: '#115e59',
    order: 9,
  },
  {
    key: 'limited',
    label: '期间限定卡池',
    jpName: '期間限定スタンプガシャ',
    shortLabel: '期间限定',
    subLabel: '常规限定卡池',
    description: '常规周期的期间限定印花卡池 Plus 及含限定的活动卡池。',
    tier: 'featured',
    isCore: true,
    color: '#ea580c',
    bg: '#fff7ed',
    border: '#fdba74',
    textColor: '#9a3412',
    order: 10,
  },
  {
    key: 'regular',
    label: '常驻新登场卡池',
    jpName: '恒常スタンプガシャ',
    shortLabel: '常驻',
    subLabel: '并入白金池',
    description: '结束后并入白金常驻池的新偶像卡池（兼容 2024 上半年无「スタンプ」旧命名）。',
    tier: 'featured',
    isCore: true,
    color: '#475569',
    bg: '#f1f5f9',
    border: '#cbd5e1',
    textColor: '#334155',
    order: 11,
  },
  {
    key: 'collab',
    label: '联动卡池',
    jpName: 'コラボガシャ',
    shortLabel: '联动',
    subLabel: '跨作品联动',
    description: '与其他作品联动举办的特别卡池。',
    tier: 'featured',
    isCore: true,
    color: '#9333ea',
    bg: '#faf5ff',
    border: '#d8b4fe',
    textColor: '#6b21a8',
    order: 12,
  },
  {
    key: 'birthday',
    label: '生日卡池（HAPPY BIRTHDAY）',
    jpName: 'HAPPY BIRTHDAY スタンプガシャ',
    shortLabel: '生日',
    subLabel: '偶像生贺限定',
    description: '各偶像生日当天开启的含限定 HAPPY BIRTHDAY 印花卡池。',
    tier: 'campaign',
    isCore: true,
    color: '#ec4899',
    bg: '#fce7f3',
    border: '#f472b6',
    textColor: '#9d174d',
    order: 13,
  },
  {
    key: 'free_pull',
    label: '免费10连·庆典卡池',
    jpName: '無料10連・記念ガシャ',
    shortLabel: '免费10连',
    subLabel: '免费抽卡活动',
    description: '每日一次免费 10 连、周年倒计时及 SSR 倍率纪念活动卡池。',
    tier: 'campaign',
    isCore: true,
    color: '#16a34a',
    bg: '#f0fdf4',
    border: '#86efac',
    textColor: '#166534',
    order: 14,
  },
  {
    key: 'mix_fest',
    label: '周年·混合限定祭',
    jpName: '前夜祭 / 混合スタンプガシャ',
    shortLabel: '混合祭',
    subLabel: '多系列同池',
    description: '黄昏/平行/单曲/限定多系列混合的前夜祭或季节庆典卡池。',
    tier: 'campaign',
    isCore: true,
    color: '#0284c7',
    bg: '#e0f2fe',
    border: '#7dd3fc',
    textColor: '#075985',
    order: 15,
  },
  {
    key: 'whisper',
    label: '耳语语音卡池',
    jpName: 'ささやきボイス付きガシャ',
    shortLabel: '耳语语音',
    subLabel: '语音副池/复刻',
    description: '附带耳语语音偶像的阶梯卡池及复刻卡池。',
    tier: 'sub',
    isCore: false,
    color: '#a855f7',
    bg: '#faf5ff',
    border: '#d8b4fe',
    textColor: '#6b21a8',
    order: 16,
  },
  {
    key: 'afterparty',
    label: 'LIVE 纪念·庆功池',
    jpName: '打ち上げ / LIVE記念ガシャ',
    shortLabel: 'LIVE庆功',
    subLabel: '演唱会纪念',
    description: '各场演唱会及巡演纪念、庆功宴卡池。',
    tier: 'sub',
    isCore: false,
    color: '#0369a1',
    bg: '#f0f9ff',
    border: '#7dd3fc',
    textColor: '#0c4a6e',
    order: 17,
  },
  {
    key: 'costume',
    label: '服装卡池',
    jpName: 'コスチュームガシャ',
    shortLabel: '服装',
    subLabel: '衣装付费/复刻',
    description: '以解锁衣装/服装为主的付费限定与复刻卡池。',
    tier: 'sub',
    isCore: false,
    color: '#6d28d9',
    bg: '#f5f3ff',
    border: '#c4b5fd',
    textColor: '#4c1d95',
    order: 18,
  },
  {
    key: 'casting_voice',
    label: '选角联动称号池',
    jpName: 'キャスコレ連動テーマボイス称号',
    shortLabel: '联动称号',
    subLabel: '选角配套副池',
    description: '与选角系列同步开启的「主题语音称号」配套卡池。',
    tier: 'sub',
    isCore: false,
    color: '#be185d',
    bg: '#fdf2f8',
    border: '#fbcfe8',
    textColor: '#831843',
    order: 19,
  },
  {
    key: 'rerun',
    label: '复刻卡池',
    jpName: '復刻ガシャ',
    shortLabel: '复刻',
    subLabel: '无偿复刻池',
    description: '往期卡池的常规复刻（不含付费限定阶梯池）。',
    tier: 'sub',
    isCore: false,
    color: '#b45309',
    bg: '#fef3c7',
    border: '#fcd34d',
    textColor: '#78350f',
    order: 20,
  },
  {
    key: 'paid_step',
    label: '付费限定·必得·自选券',
    jpName: '有償限定・確定・セレチケ',
    shortLabel: '付费/必得',
    subLabel: '衍生付费池',
    description: '付费限定阶梯池、SSR 必得、有利 UP、自选券配套等衍生卡池。',
    tier: 'sub',
    isCore: false,
    color: '#64748b',
    bg: '#f8fafc',
    border: '#cbd5e1',
    textColor: '#475569',
    order: 21,
  },
  {
    key: 'other',
    label: '其他卡池',
    jpName: 'その他ガシャ関連',
    shortLabel: '其他',
    subLabel: '未分类卡池',
    description: '未归入上述系列的特殊纪念或联动卡池。',
    tier: 'sub',
    isCore: false,
    color: '#71717a',
    bg: '#f4f4f5',
    border: '#d4d4d8',
    textColor: '#3f3f46',
    order: 22,
  },
];

export const SERIES_META_MAP: Record<GashaSeriesKey, SeriesMeta> = Object.fromEntries(
  SERIES_META_LIST.map((m) => [m.key, m]),
) as Record<GashaSeriesKey, SeriesMeta>;

export function getTypeMeta(type: string) {
  return (
    ANNOUNCE_TYPE_META[type] ?? {
      label: type || '通知',
      color: '#475569',
      bg: '#f1f5f9',
      border: '#cbd5e1',
    }
  );
}

export function getSeriesMeta(key: GashaSeriesKey): SeriesMeta {
  return SERIES_META_MAP[key] ?? SERIES_META_MAP.other;
}
