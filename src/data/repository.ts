import Papa from 'papaparse';
import { normalizeStoryPath, stripBom, trimSpaces } from '../core/normalize';
import { compileTemplateCsv, TemplateTextMatcher } from '../core/template-matcher';
import { type DataCache, IndexedDbCache } from './cache-idb';
import { parseKeyValueCsv, parseStoryCsv, type ParsedStoryCsv } from './csv';
import {
  loadCachedTextFile,
  loadManifest,
  type LoadedManifest,
  type ManifestData,
  type StoryIndexTuple,
} from './manifest';
import {
  buildSourceList,
  readPreferredSource,
  writePreferredSource,
  type TextFetcher,
} from './sources';

export const CUSTOM_SOURCE_STORAGE_KEY = 'sczh:customSource';

export interface ImageRule {
  url: string;
  version: string;
}

export interface DataRepositoryOptions {
  cache?: DataCache;
  customSource?: string | null;
  fetcher?: TextFetcher;
  timeoutMs?: number;
}

export function readCustomSource(): string | null {
  try {
    return localStorage.getItem(CUSTOM_SOURCE_STORAGE_KEY);
  } catch {
    return null;
  }
}

export function writeCustomSource(url: string | null): void {
  try {
    if (!url || !url.trim()) {
      localStorage.removeItem(CUSTOM_SOURCE_STORAGE_KEY);
    } else {
      localStorage.setItem(CUSTOM_SOURCE_STORAGE_KEY, url.trim());
    }
  } catch {
    // Ignore storage errors
  }
}

export class DataRepository {
  readonly cache: DataCache;
  private readonly sources: string[];
  private readonly hasCustomSource: boolean;
  private readonly fetcher?: TextFetcher;
  private readonly timeoutMs: number;

  private manifestPromise: Promise<LoadedManifest> | null = null;
  private activeSource: string | null = null;
  private storyIndexPromise: Promise<Map<string, { hash: string; isAI: boolean }>> | null = null;
  private pictureMapPromise: Promise<Map<string, string>> | null = null;
  private imageMapPromise: Promise<Map<string, ImageRule>> | null = null;
  private kvPromises = new Map<string, Promise<Map<string, string>>>();
  private idolNameMapPromise: Promise<Map<string, string>> | null = null;
  private compactVoiceMapPromise: Promise<Map<string, string>> | null = null;
  private profileMapPromise: Promise<Map<string, Record<string, string>>> | null = null;
  private templatePromises = new Map<string, Promise<TemplateTextMatcher>>();
  private storyPromises = new Map<string, Promise<ParsedStoryCsv | null>>();

  constructor(options: DataRepositoryOptions = {}) {
    this.cache = options.cache ?? new IndexedDbCache();
    const effectiveCustom = options.customSource !== undefined ? options.customSource : readCustomSource();
    this.hasCustomSource = Boolean(effectiveCustom && /^https?:\/\//i.test(effectiveCustom.trim()));
    this.sources = buildSourceList(effectiveCustom);
    this.activeSource = !this.hasCustomSource ? readPreferredSource(this.sources) : null;
    this.fetcher = options.fetcher;
    this.timeoutMs = options.timeoutMs ?? 6000;
  }

  getSources(): readonly string[] {
    return this.sources;
  }

  getActiveBaseUrl(): string {
    return this.activeSource ?? this.sources[0];
  }

  async getManifest(): Promise<LoadedManifest> {
    if (!this.manifestPromise) {
      this.manifestPromise = loadManifest({
        cache: this.cache,
        sources: this.getOrderedSources(),
        fetcher: this.fetcher,
        timeoutMs: this.timeoutMs,
        race: !this.hasCustomSource,
        revalidateIntervalMs: 60_000,
        onBackgroundUpdate: (fresh) => {
          if (/^https?:\/\//i.test(fresh.source)) {
            this.activeSource = fresh.source;
            if (!this.hasCustomSource) {
              writePreferredSource(fresh.source);
            }
          }
        },
      }).then((loaded) => {
        if (!loaded.fromCache && /^https?:\/\//i.test(loaded.source)) {
          this.activeSource = loaded.source;
          if (!this.hasCustomSource) {
            writePreferredSource(loaded.source);
          }
        }
        return loaded;
      });
    }
    return this.manifestPromise;
  }

  async loadTextByManifest(relPath: string): Promise<string | null> {
    const { manifest } = await this.getManifest();
    const hash = manifest.files[relPath];
    if (!hash) return null;
    const res = await loadCachedTextFile(relPath, hash, {
      cache: this.cache,
      sources: this.getOrderedSources(),
      fetcher: this.fetcher,
      timeoutMs: this.timeoutMs,
    });
    return res.text;
  }

  private getOrderedSources(): readonly string[] {
    if (!this.activeSource) return this.sources;
    return [this.activeSource, ...this.sources.filter((s) => s !== this.activeSource)];
  }

  async getStoryIndex(): Promise<Map<string, { hash: string; isAI: boolean }>> {
    if (!this.storyIndexPromise) {
      this.storyIndexPromise = (async () => {
        const text = await this.loadTextByManifest('story-index.json');
        const map = new Map<string, { hash: string; isAI: boolean }>();
        if (!text) return map;
        const list = JSON.parse(text) as StoryIndexTuple[];
        for (const item of list) {
          if (item[0] && item[1]) {
            map.set(normalizeStoryPath(item[0]), {
              hash: item[1],
              isAI: Boolean(item[2]),
            });
          }
        }
        return map;
      })();
    }
    return this.storyIndexPromise;
  }

  async getStory(logicalPath: string): Promise<ParsedStoryCsv | null> {
    const norm = normalizeStoryPath(logicalPath);
    if (!this.storyPromises.has(norm)) {
      this.storyPromises.set(
        norm,
        (async () => {
          const index = await this.getStoryIndex();
          const entry = index.get(norm);
          if (!entry) return null;
          const relPath = `data/story/${entry.hash}.csv`;
          const res = await loadCachedTextFile(relPath, entry.hash, {
            cache: this.cache,
            sources: this.getOrderedSources(),
            fetcher: this.fetcher,
            timeoutMs: this.timeoutMs,
          });
          const parsed = parseStoryCsv(res.text);
          if (entry.isAI && !parsed.isAI) {
            parsed.isAI = true;
          }
          return parsed;
        })().catch(() => null),
      );
    }
    return this.storyPromises.get(norm)!;
  }

  async getKeyValueMap(
    relPath: string,
    keyField = 'text',
    valueField = 'trans',
  ): Promise<Map<string, string>> {
    const cacheKey = `${relPath}|${keyField}|${valueField}`;
    if (!this.kvPromises.has(cacheKey)) {
      this.kvPromises.set(
        cacheKey,
        (async () => {
          const text = await this.loadTextByManifest(relPath);
          if (!text) return new Map<string, string>();
          return parseKeyValueCsv(text, keyField, valueField);
        })().catch(() => new Map<string, string>()),
      );
    }
    return this.kvPromises.get(cacheKey)!;
  }

  getPhraseMap(): Promise<Map<string, string>> {
    return this.getKeyValueMap('data/phrase.csv', 'id', 'trans');
  }

  getCommonTextMap(): Promise<Map<string, string>> {
    return this.getKeyValueMap('data/common.csv', 'text', 'trans');
  }

  getTypeTextMap(): Promise<Map<string, string>> {
    return this.getKeyValueMap('data/type-text.csv', 'text', 'trans');
  }

  getCommStoryMap(): Promise<Map<string, string>> {
    return this.getKeyValueMap('data/comm-story.csv', 'text', 'trans');
  }

  async getCompactVoiceMap(): Promise<Map<string, string>> {
    if (!this.compactVoiceMapPromise) {
      this.compactVoiceMapPromise = (async () => {
        const [typeTextMap, commStoryMap] = await Promise.all([
          this.getTypeTextMap(),
          this.getCommStoryMap(),
        ]);
        const compact = new Map<string, string>();
        for (const [k, v] of typeTextMap) {
          const c = k.replace(/[\s\u3000]+/g, '');
          if (c && !compact.has(c)) compact.set(c, v);
        }
        for (const [k, v] of commStoryMap) {
          const c = k.replace(/[\s\u3000]+/g, '');
          if (c && !compact.has(c)) compact.set(c, v);
        }
        return compact;
      })().catch(() => new Map<string, string>());
    }
    return this.compactVoiceMapPromise;
  }

  getNameMap(): Promise<Map<string, string>> {
    return this.getKeyValueMap('data/name.csv', 'name', 'trans');
  }

  getIdolNameMap(): Promise<Map<string, string>> {
    if (!this.idolNameMapPromise) {
      this.idolNameMapPromise = this.getKeyValueMap('data/etc/idol-name.csv', 'name', 'trans').then(
        (base) => {
          const expanded = new Map<string, string>(base);
          for (const [k, v] of base) {
            const compactK = k.replace(/[\s\u3000]+/g, '');
            const compactV = v.replace(/[\s\u3000]+/g, '');
            if (compactK && compactK !== k && !expanded.has(compactK)) {
              expanded.set(compactK, compactV);
            }
          }
          return expanded;
        },
      );
    }
    return this.idolNameMapPromise;
  }

  async getProfileMap(): Promise<Map<string, Record<string, string>>> {
    if (!this.profileMapPromise) {
      this.profileMapPromise = (async () => {
        const text = await this.loadTextByManifest('data/profile.csv');
        const map = new Map<string, Record<string, string>>();
        if (!text) return map;
        const parsed = Papa.parse<Record<string, string>>(stripBom(text), {
          header: true,
          skipEmptyLines: true,
        });
        for (const row of parsed.data) {
          const id = trimSpaces(row.id);
          if (id) map.set(id, row);
        }
        return map;
      })().catch(() => new Map<string, Record<string, string>>());
    }
    return this.profileMapPromise;
  }

  async getTemplateMatcher(relPath: string): Promise<TemplateTextMatcher> {
    if (!this.templatePromises.has(relPath)) {
      this.templatePromises.set(
        relPath,
        (async () => {
          const [csv, idolNameMap] = await Promise.all([
            this.loadTextByManifest(relPath),
            this.getIdolNameMap(),
          ]);
          if (!csv) {
            return new TemplateTextMatcher({ textMap: new Map(), wordMaps: [], expMap: new Map() });
          }
          return new TemplateTextMatcher(compileTemplateCsv(csv, { nameMap: idolNameMap }));
        })().catch(
          () => new TemplateTextMatcher({ textMap: new Map(), wordMaps: [], expMap: new Map() }),
        ),
      );
    }
    return this.templatePromises.get(relPath)!;
  }

  async getImageMap(): Promise<Map<string, ImageRule>> {
    if (!this.imageMapPromise) {
      this.imageMapPromise = (async () => {
        const text = await this.loadTextByManifest('data/etc/image.csv');
        const map = new Map<string, ImageRule>();
        if (!text) return map;
        const parsed = Papa.parse<Record<string, string>>(stripBom(text), {
          header: true,
          skipEmptyLines: true,
        });
        for (const row of parsed.data) {
          const name = trimSpaces(row.name);
          const url = trimSpaces(row.url);
          const version = trimSpaces(row.version) || '1';
          if (name && url) {
            map.set(name, { url, version });
          }
        }
        return map;
      })().catch(() => new Map<string, ImageRule>());
    }
    return this.imageMapPromise;
  }

  async getPictureMap(): Promise<Map<string, string>> {
    if (!this.pictureMapPromise) {
      this.pictureMapPromise = (async () => {
        const text = await this.loadTextByManifest('picture.json');
        const map = new Map<string, string>();
        if (!text) return map;
        const list = JSON.parse(text) as Array<[string, string]>;
        for (const [key, hash] of list) {
          if (key && hash) map.set(key, hash);
        }
        return map;
      })().catch(() => new Map<string, string>());
    }
    return this.pictureMapPromise;
  }

  buildAssetUrl(relPath: string, manifest: ManifestData): string | null {
    const hash = manifest.files[relPath];
    if (!hash) return null;
    const base = this.getActiveBaseUrl().replace(/\/+$/, '');
    const cleanRel = relPath.replace(/^\/+/, '');
    return `${base}/${cleanRel}?v=${encodeURIComponent(hash)}`;
  }

  buildAssetUrls(relPath: string, manifest: ManifestData): string[] {
    const hash = manifest.files[relPath];
    if (!hash) return [];
    const cleanRel = relPath.replace(/^\/+/, '');
    const qs = `?v=${encodeURIComponent(hash)}`;
    const bases = this.getOrderedSources();
    const urls: string[] = [];
    for (const rawBase of bases) {
      const url = `${rawBase.replace(/\/+$/, '')}/${cleanRel}${qs}`;
      if (!urls.includes(url)) urls.push(url);
    }
    return urls;
  }

  async clearCache(): Promise<void> {
    await this.cache.clear();
    writePreferredSource(null);
    this.activeSource = null;
    this.manifestPromise = null;
    this.storyIndexPromise = null;
    this.pictureMapPromise = null;
    this.imageMapPromise = null;
    this.kvPromises.clear();
    this.idolNameMapPromise = null;
    this.compactVoiceMapPromise = null;
    this.profileMapPromise = null;
    this.templatePromises.clear();
    this.storyPromises.clear();
  }
}
