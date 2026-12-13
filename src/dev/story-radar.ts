import { normalizeStoryPath } from '../core';

export const STORY_RADAR_ENABLED_KEY = 'sczh:storyRadar';
export const STORY_RADAR_BASELINE_KEY = 'sczh:storyRadarBaseline';

export const STORY_RADAR_CATEGORIES = new Set<string>([
  'produce_events',
  'support_events',
  'game_event_communications',
  'special_communications',
  'produce_communications',
  'produce_communication_auditions',
  'produce_communication_cheers',
  'produce_communication_judges',
  'produce_communication_promise_results',
  'produce_communication_televisions',
  'produce_communications_promises',
  'support_skills',
  'mypage_communications',
  'business_unit_communication',
]);

export const RADAR_CHARACTER_NAMES: Readonly<Record<string, string>> = {
  '001': '樱木真乃',
  '002': '风野灯织',
  '003': '八宫巡',
  '004': '月冈恋钟',
  '005': '田中摩美美',
  '006': '白濑咲耶',
  '007': '三峰结华',
  '008': '幽谷雾子',
  '009': '小宫果穗',
  '010': '园田智代子',
  '011': '西城树里',
  '012': '杜野凛世',
  '013': '有栖川夏叶',
  '014': '大崎甘奈',
  '015': '大崎甜花',
  '016': '桑山千雪',
  '017': '芹泽朝日',
  '018': '黛冬优子',
  '019': '和泉爱依',
  '020': '浅仓透',
  '021': '樋口圆香',
  '022': '福丸小糸',
  '023': '市川雏菜',
  '024': '七草日花',
  '025': '绯田美琴',
  '026': '斑鸠路加',
  '027': '铃木羽那',
  '028': '郁田阳希',
  '091': '七草叶月',
};

export interface RadarStoryEntry {
  /** Normalized logical story path matching story-index.json (e.g. `produce_events/200302201.json`) */
  path: string;
  category: string;
  storyId: string;
  characterId?: string;
  characterName?: string;
  cardType?: 'Produce' | 'Support';
  cardSequence?: string;
  storySequence?: string;
}

export interface StoryRadarBaseline {
  savedAt: string;
  paths: string[];
}

export interface StoryRadarScanResult {
  scannedAt: string;
  totalGameStories: number;
  hasBaseline: boolean;
  baselineSavedAt: string | null;
  newSinceBaseline: RadarStoryEntry[];
  uncoveredStories: RadarStoryEntry[];
  byCategory: Record<string, number>;
  newByCategory: Record<string, number>;
  allPaths: string[];
}

/**
 * Default OFF: keeps normal players at zero startup cost.
 */
export function readStoryRadarFlag(): boolean {
  try {
    return localStorage.getItem(STORY_RADAR_ENABLED_KEY) === 'on';
  } catch {
    return false;
  }
}

export function toggleStoryRadarFlag(): boolean {
  const next = !readStoryRadarFlag();
  try {
    localStorage.setItem(STORY_RADAR_ENABLED_KEY, next ? 'on' : 'off');
  } catch {
    // Ignore storage restriction
  }
  return next;
}

export function readStoryRadarBaseline(): StoryRadarBaseline | null {
  try {
    const raw = localStorage.getItem(STORY_RADAR_BASELINE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<StoryRadarBaseline>;
    if (!Array.isArray(parsed.paths)) return null;
    return {
      savedAt: typeof parsed.savedAt === 'string' ? parsed.savedAt : '',
      paths: parsed.paths.filter((p): p is string => typeof p === 'string' && p.length > 0),
    };
  } catch {
    return null;
  }
}

export function writeStoryRadarBaseline(
  paths: readonly string[],
  savedAt = new Date().toISOString(),
): StoryRadarBaseline {
  const uniqueSorted = Array.from(new Set(paths)).sort();
  const baseline: StoryRadarBaseline = { savedAt, paths: uniqueSorted };
  try {
    localStorage.setItem(STORY_RADAR_BASELINE_KEY, JSON.stringify(baseline));
  } catch {
    // Ignore storage quota errors
  }
  return baseline;
}

export function parseRadarStoryUrl(rawUrl: unknown): RadarStoryEntry | null {
  if (typeof rawUrl !== 'string' || !rawUrl) return null;
  const cleaned = rawUrl
    .replace(/\\/g, '/')
    .replace(/[?#].*$/, '')
    .replace(/^\/+/, '');
  const match = cleaned.match(/(?:^|\/)json\/([a-z0-9_-]+)\/([a-z0-9_-]+)\.json$/i);
  if (!match) return null;
  const category = match[1].toLowerCase();
  if (!STORY_RADAR_CATEGORIES.has(category)) return null;
  const storyId = match[2];
  const logicalPath = normalizeStoryPath(`${category}/${storyId}.json`);

  const entry: RadarStoryEntry = {
    path: logicalPath,
    category,
    storyId,
  };

  if (category === 'produce_events' && /^[23]\d{8}$/.test(storyId)) {
    const characterId = storyId.slice(1, 4);
    entry.characterId = characterId;
    entry.characterName = RADAR_CHARACTER_NAMES[characterId] ?? '';
    entry.cardType = storyId[0] === '2' ? 'Produce' : 'Support';
    entry.cardSequence = storyId.slice(4, 7);
    entry.storySequence = storyId.slice(7, 9);
  }

  return entry;
}

export function extractRadarStoriesFromUrls(urls: readonly unknown[]): RadarStoryEntry[] {
  const map = new Map<string, RadarStoryEntry>();
  for (const raw of urls) {
    const entry = parseRadarStoryUrl(raw);
    if (entry && !map.has(entry.path)) {
      map.set(entry.path, entry);
    }
  }
  return Array.from(map.values()).sort((a, b) => a.path.localeCompare(b.path));
}

function countByCategory(entries: readonly RadarStoryEntry[]): Record<string, number> {
  const counts: Record<string, number> = {};
  for (const e of entries) {
    counts[e.category] = (counts[e.category] ?? 0) + 1;
  }
  return counts;
}

/**
 * Pure diff of in-memory game ASSET_MAP URLs against:
 * 1. Local scan baseline (exact newly released stories since last scan)
 * 2. Loaded ShinyColors-zh `story-index.json` (stories without human or AI coverage)
 */
export function scanRadarDiff(params: {
  urls: readonly unknown[];
  storyIndexKeys: ReadonlySet<string>;
  baseline: StoryRadarBaseline | null;
  scannedAt?: string;
}): StoryRadarScanResult {
  const scannedAt = params.scannedAt ?? new Date().toISOString();
  const entries = extractRadarStoriesFromUrls(params.urls);
  const allPaths = entries.map((e) => e.path);
  const uncoveredStories = entries.filter((e) => !params.storyIndexKeys.has(e.path));

  const baselineSet = params.baseline ? new Set(params.baseline.paths) : null;
  const newSinceBaseline = baselineSet
    ? entries.filter((e) => !baselineSet.has(e.path))
    : [];

  return {
    scannedAt,
    totalGameStories: entries.length,
    hasBaseline: Boolean(params.baseline),
    baselineSavedAt: params.baseline?.savedAt ?? null,
    newSinceBaseline,
    uncoveredStories,
    byCategory: countByCategory(uncoveredStories),
    newByCategory: countByCategory(newSinceBaseline),
    allPaths,
  };
}

export function formatRadarSummaryText(result: StoryRadarScanResult): string {
  const lines: string[] = [
    `ShinyColors-zh 新剧情雷达扫描报告 (${result.scannedAt})`,
    `游戏清单剧情总数: ${result.totalGameStories}`,
    `汉化包未覆盖总计: ${result.uncoveredStories.length}`,
    result.hasBaseline
      ? `相对上次基线新增: ${result.newSinceBaseline.length} (基线时间: ${result.baselineSavedAt})`
      : '相对上次基线新增: 首次扫描（已自动建立基线）',
  ];

  if (result.newSinceBaseline.length > 0) {
    lines.push('', '=== 本次新上线剧情 ===');
    for (const item of result.newSinceBaseline.slice(0, 60)) {
      const tag = item.characterName
        ? ` [${item.cardType === 'Produce' ? 'P卡' : 'S卡'}·${item.characterName}]`
        : '';
      lines.push(`- ${item.path}${tag}`);
    }
    if (result.newSinceBaseline.length > 60) {
      lines.push(`... 其余 ${result.newSinceBaseline.length - 60} 话详见导出 JSON`);
    }
  }

  return lines.join('\n');
}

export function exportRadarReportJson(result: StoryRadarScanResult): string {
  return (
    JSON.stringify(
      {
        scannedAt: result.scannedAt,
        totalGameStories: result.totalGameStories,
        hasBaseline: result.hasBaseline,
        baselineSavedAt: result.baselineSavedAt,
        newSinceBaselineCount: result.newSinceBaseline.length,
        uncoveredCount: result.uncoveredStories.length,
        newByCategory: result.newByCategory,
        uncoveredByCategory: result.byCategory,
        newSinceBaseline: result.newSinceBaseline,
        uncoveredStories: result.uncoveredStories,
      },
      null,
      2,
    ) + '\n'
  );
}
