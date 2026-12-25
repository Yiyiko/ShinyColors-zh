export type AnnounceTabKey = 'update' | 'topics' | 'problem' | 'contents';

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

export const ANNOUNCE_TYPE_META: Record<
  string,
  { label: string; color: string; bg: string; border: string }
> = {
  campaign: {
    label: 'キャンペーン',
    color: '#0369a1',
    bg: '#e0f2fe',
    border: '#7dd3fc',
  },
  gasha: {
    label: 'ガシャ',
    color: '#c2410c',
    bg: '#ffedd5',
    border: '#fdba74',
  },
  event: {
    label: 'イベント',
    color: '#0f766e',
    bg: '#ccfbf1',
    border: '#5eead4',
  },
  event_notice: {
    label: 'イベント予告',
    color: '#0e7490',
    bg: '#cffafe',
    border: '#67e8f9',
  },
  update: {
    label: 'アップデート',
    color: '#15803d',
    bg: '#dcfce7',
    border: '#86efac',
  },
  maintenance: {
    label: 'メンテナンス',
    color: '#7e22ce',
    bg: '#f3e8ff',
    border: '#d8b4fe',
  },
  problem: {
    label: '不具合',
    color: '#be123c',
    bg: '#ffe4e6',
    border: '#fda4af',
  },
  ticket: {
    label: 'チケット',
    color: '#a16207',
    bg: '#fef9c3',
    border: '#fde047',
  },
  ticket_v2: {
    label: 'チケット',
    color: '#a16207',
    bg: '#fef9c3',
    border: '#fde047',
  },
  song_info: {
    label: '楽曲情報',
    color: '#be185d',
    bg: '#fce7f3',
    border: '#f9a8d4',
  },
  package: {
    label: 'パッケージ',
    color: '#4338ca',
    bg: '#e0e7ff',
    border: '#a5b4fc',
  },
  information: {
    label: 'お知らせ',
    color: '#475569',
    bg: '#f1f5f9',
    border: '#cbd5e1',
  },
};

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
