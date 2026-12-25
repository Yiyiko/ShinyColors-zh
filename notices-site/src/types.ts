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
  label: string;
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
  { key: 'all', label: 'すべて', subLabel: '全部公告' },
  { key: 'topics', label: 'トピックス', subLabel: '主题' },
  { key: 'problem', label: 'メンテナンス・不具合', subLabel: '维护·问题' },
  { key: 'contents', label: 'コンテンツ情報', subLabel: '内容信息' },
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
  campaign: { label: 'キャンペーン', color: '#0369a1', bg: '#e0f2fe', border: '#7dd3fc' },
  gasha: { label: 'ガシャ', color: '#c2410c', bg: '#ffedd5', border: '#fdba74' },
  event: { label: 'イベント', color: '#0f766e', bg: '#ccfbf1', border: '#5eead4' },
  event_notice: { label: 'イベント予告', color: '#0e7490', bg: '#cffafe', border: '#67e8f9' },
  update: { label: 'アップデート', color: '#15803d', bg: '#dcfce7', border: '#86efac' },
  maintenance: { label: 'メンテナンス', color: '#7e22ce', bg: '#f3e8ff', border: '#d8b4fe' },
  problem: { label: '不具合', color: '#be123c', bg: '#ffe4e6', border: '#fda4af' },
  ticket: { label: 'チケット', color: '#a16207', bg: '#fef9c3', border: '#fde047' },
  ticket_v2: { label: 'チケット', color: '#a16207', bg: '#fef9c3', border: '#fde047' },
  song_info: { label: '楽曲情報', color: '#be185d', bg: '#fce7f3', border: '#f9a8d4' },
  package: { label: 'パッケージ', color: '#4338ca', bg: '#e0e7ff', border: '#a5b4fc' },
  information: { label: 'お知らせ', color: '#475569', bg: '#f1f5f9', border: '#cbd5e1' },
};

export const SERIES_META_LIST: readonly SeriesMeta[] = [
  {
    key: 'casting',
    label: 'キャスティングコレクション',
    shortLabel: 'キャスコレ',
    subLabel: '演出/台本限定',
    description: 'アイドルの演技にフォーカスした限定コレクション（台本・専用ホームボイス付き）。',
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
    label: 'プレリュードコレクション',
    shortLabel: 'プレコレ',
    subLabel: '幼少期/過去編',
    description: 'アイドルたちの過去・幼少期を描く月次限定シリーズ。',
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
    label: 'トワイライツコレクション',
    shortLabel: 'トワコレ',
    subLabel: '最上位限定',
    description: '強力スキル・特別演出を備えた最上位限定コレクション。',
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
    label: 'パラレルコレクション',
    shortLabel: 'パラコレ',
    subLabel: 'IF/未来編限定',
    description: 'アイドルたちの別世界線・未来の姿を描く限定シリーズ。',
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
    label: 'My Songs Collection',
    shortLabel: 'マイコレ',
    subLabel: 'ソロMV限定',
    description: 'ソロ楽曲 MV・アナザー ver. 解放付きの限定シリーズ。',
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
    label: 'REFRAC7IONS 特別ガシャ',
    shortLabel: 'REFRAC7IONS',
    subLabel: '企画連動限定',
    description: 'REFRAC7IONS プロジェクト連動の特別アイドルスタンプガシャ。',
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
    label: '特別ピンナップ',
    shortLabel: 'ピンナップ',
    subLabel: '单卡特别画幅',
    description: '特別ピンナップアイドルスタンプガシャ（季節・テーマ単体ピックアップ）。',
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
    label: '特別企画・テーマ',
    shortLabel: '特別テーマ',
    subLabel: '剧场/企划卡池',
    description: 'ワーキングスナップ / シャッフリング / シチュエーションドラマ / シャイニーアクト / シャニマスファンタジー / サマーアイドル等。',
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
    label: 'シャイニーエクスパンション',
    shortLabel: 'エクスパンション',
    subLabel: 'SE拡張限定',
    description: '「〜シャイニーエクスパンション〜」冠名付きの期間限定スタンプガシャ。',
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
    label: '期間限定ガシャ',
    shortLabel: '期間限定',
    subLabel: '常规限定卡池',
    description: '通常サイクルの期間限定スタンプガシャPlus・限定入りキャンペーンガシャ。',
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
    label: '恒常スタンプ / 新登場',
    shortLabel: '恒常',
    subLabel: '常驻新卡池',
    description: 'プラチナガシャ合流型の通常新規アイドルガシャ（2024上半期の旧形式含む）。',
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
    label: 'コラボガシャ',
    shortLabel: 'コラボ',
    subLabel: '联动限定',
    description: '他作品コラボレーション記念の特別ガシャ。',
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
    label: 'HAPPY BIRTHDAY',
    shortLabel: 'BD誕生日',
    subLabel: '偶像生日卡池',
    description: '各アイドルの誕生日に開催される限定入り HAPPY BIRTHDAY スタンプガシャ。',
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
    label: '無料10連・記念ガシャ',
    shortLabel: '無料10連',
    subLabel: '免费抽卡活动',
    description: '1日1回10連無料ガシャ・周年カウントダウン/SSR倍記念ガシャ。',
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
    label: '周年・混合限定祭',
    shortLabel: '混合祭',
    subLabel: '前夜祭/多系列混合',
    description: 'トワコレ/パラコレ/マイコレ/限定が混在する周年・季節前夜祭スタンプガシャ。',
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
    label: 'ささやきボイス付き',
    shortLabel: 'ささやき',
    subLabel: '耳语语音复刻/付费',
    description: 'ささやきボイス付きアイドルのステップアップ・復刻ガシャ。',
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
    label: 'LIVE打ち上げガシャ',
    shortLabel: '打ち上げ',
    subLabel: '演唱会纪念',
    description: '各ライブ・ユニットイベント終了記念の打ち上げガシャ。',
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
    label: 'コスチュームガシャ',
    shortLabel: '衣装ガシャ',
    subLabel: '服装限定/复刻',
    description: '衣装・コスチューム解放を目的とした有償限定/復刻ガシャ。',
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
    label: 'キャスコレ連動称号',
    shortLabel: '連動称号',
    subLabel: 'キャスコレ副池',
    description: 'キャスティングコレクションと同時開催される「テーマボイス称号」付きガシャ。',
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
    label: '復刻ガシャ',
    shortLabel: '復刻',
    subLabel: '无偿复刻卡池',
    description: '過去開催ガシャの通常復刻（有償限定ステップアップ除く）。',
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
    label: '有償限定・確定・セレチケ',
    shortLabel: '有償/確定',
    subLabel: '付费步进/必得',
    description: '有償限定ステップアップ、SSR確定、有利PU、セレチケ付き等の派生ガシャ。',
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
    label: 'その他ガシャ関連',
    shortLabel: 'その他',
    subLabel: '其他卡池',
    description: '上記に分類されない特殊な開催記念・連動ガシャ。',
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
      label: type || 'お知らせ',
      color: '#475569',
      bg: '#f1f5f9',
      border: '#cbd5e1',
    }
  );
}

export function getSeriesMeta(key: GashaSeriesKey): SeriesMeta {
  return SERIES_META_MAP[key] ?? SERIES_META_MAP.other;
}
