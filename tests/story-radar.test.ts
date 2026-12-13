import { describe, expect, it, beforeEach } from 'vitest';
import {
  STORY_RADAR_BASELINE_KEY,
  STORY_RADAR_ENABLED_KEY,
  exportRadarReportJson,
  extractRadarStoriesFromUrls,
  formatRadarSummaryText,
  parseRadarStoryUrl,
  readStoryRadarBaseline,
  readStoryRadarFlag,
  scanRadarDiff,
  toggleStoryRadarFlag,
  writeStoryRadarBaseline,
} from '../src/dev/story-radar';

function createMemoryStorage(): Storage {
  const map = new Map<string, string>();
  return {
    get length() {
      return map.size;
    },
    clear: () => map.clear(),
    getItem: (k) => (map.has(k) ? map.get(k)! : null),
    key: (i) => Array.from(map.keys())[i] ?? null,
    removeItem: (k) => {
      map.delete(k);
    },
    setItem: (k, v) => {
      map.set(k, String(v));
    },
  };
}

describe('Story Radar (read-only ASSET_MAP diff)', () => {
  beforeEach(() => {
    Object.defineProperty(globalThis, 'localStorage', {
      value: createMemoryStorage(),
      configurable: true,
    });
  });

  it('defaults to OFF and persists toggle & baseline cleanly', () => {
    expect(readStoryRadarFlag()).toBe(false);
    expect(toggleStoryRadarFlag()).toBe(true);
    expect(readStoryRadarFlag()).toBe(true);
    expect(localStorage.getItem(STORY_RADAR_ENABLED_KEY)).toBe('on');
    expect(toggleStoryRadarFlag()).toBe(false);

    expect(readStoryRadarBaseline()).toBeNull();
    writeStoryRadarBaseline(
      ['produce_events/200302201.json', 'special_communications/490290054.json'],
      '2026-12-13T00:00:00.000Z',
    );
    const loaded = readStoryRadarBaseline();
    expect(loaded?.paths).toEqual([
      'produce_events/200302201.json',
      'special_communications/490290054.json',
    ]);
    expect(localStorage.getItem(STORY_RADAR_BASELINE_KEY)).toContain('200302201');
  });

  it('parses valid story URLs, ignores non-story assets, and infers P/S card character metadata', () => {
    const pCard = parseRadarStoryUrl('/assets/json/produce_events/200402201.json?v=abc123');
    expect(pCard).toEqual({
      path: 'produce_events/200402201.json',
      category: 'produce_events',
      storyId: '200402201',
      characterId: '004',
      characterName: '月冈恋钟',
      cardType: 'Produce',
      cardSequence: '022',
      storySequence: '01',
    });

    const sCard = parseRadarStoryUrl('json/produce_events/302401502.json');
    expect(sCard?.cardType).toBe('Support');
    expect(sCard?.characterName).toBe('七草日花');

    const special = parseRadarStoryUrl('https://cdn.example/json/special_communications/490290054.json');
    expect(special).toEqual({
      path: 'special_communications/490290054.json',
      category: 'special_communications',
      storyId: '490290054',
    });

    expect(parseRadarStoryUrl('images/content/idols/card/1040010040.jpg')).toBeNull();
    expect(parseRadarStoryUrl('json/unknown_bucket/12345.json')).toBeNull();
  });

  it('computes both baseline delta and uncovered diff against story-index.json', () => {
    const urls = [
      'json/produce_events/200402201.json?v=1',
      'json/produce_events/200402201.json?v=2', // duplicate
      'json/produce_events/302401501.json',
      'json/game_event_communications/400990001.json',
      'images/ui/common/parts.json', // ignored
    ];

    const extracted = extractRadarStoriesFromUrls(urls);
    expect(extracted).toHaveLength(3);

    const storyIndexKeys = new Set(['produce_events/200402201.json']);
    const baseline = {
      savedAt: '2026-12-10T00:00:00.000Z',
      paths: ['produce_events/200402201.json', 'produce_events/302401501.json'],
    };

    const res = scanRadarDiff({
      urls,
      storyIndexKeys,
      baseline,
      scannedAt: '2026-12-13T05:00:00.000Z',
    });

    expect(res.totalGameStories).toBe(3);
    expect(res.hasBaseline).toBe(true);
    expect(res.newSinceBaseline.map((x) => x.path)).toEqual([
      'game_event_communications/400990001.json',
    ]);
    expect(res.uncoveredStories.map((x) => x.path)).toEqual([
      'game_event_communications/400990001.json',
      'produce_events/302401501.json',
    ]);
    expect(res.byCategory).toEqual({
      game_event_communications: 1,
      produce_events: 1,
    });

    const summary = formatRadarSummaryText(res);
    expect(summary).toContain('相对上次基线新增: 1');
    expect(summary).toContain('game_event_communications/400990001.json');

    const json = JSON.parse(exportRadarReportJson(res)) as { newSinceBaselineCount: number; uncoveredCount: number };
    expect(json.newSinceBaselineCount).toBe(1);
    expect(json.uncoveredCount).toBe(2);
  });
});
