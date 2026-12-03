import { normalizeLookupText, normalizeStoryPath } from '../core/normalize';
import type { StoryItem } from '../core/story-matcher';
import { type DataCache, IndexedDbCache } from '../data/cache-idb';
import { getMtPreset, loadMtConfig, saveMtConfig, type MtConfig } from './config';
import { defaultMtHttpClient, type MtHttpClient } from './http';
import {
  dispatchProviderTranslate,
  translateWithFreeGoogle,
  type TranslateLineInput,
} from './providers';

export interface StoryMtResult {
  texts: Map<number, string>;
  selects: Map<number, string>;
  engineLabel: string;
  fromCache: boolean;
  usedFallback: boolean;
}

export interface CachedStoryMtPayload {
  texts: Array<[number, string]>;
  selects: Array<[number, string]>;
  engineLabel: string;
}

export interface TestConnectionResult {
  ok: boolean;
  engineLabel: string;
  sampleOutput?: string;
  elapsedMs: number;
  usedFallback?: boolean;
  error?: string;
}

function quickHash(text: string): string {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0).toString(16).padStart(8, '0');
}

export class RuntimeTranslator {
  private readonly cache: DataCache;
  private readonly http: MtHttpClient;
  private readonly freeCooldownMs: number;
  private readonly now: () => number;
  private config: MtConfig;
  private inflightStories = new Map<string, Promise<StoryMtResult | null>>();
  private voiceMemCache = new Map<string, string>();
  private freeCircuitOpenUntil = 0;

  constructor(
    options: {
      cache?: DataCache;
      http?: MtHttpClient;
      config?: MtConfig;
      freeCooldownMs?: number;
      now?: () => number;
    } = {},
  ) {
    this.cache = options.cache ?? new IndexedDbCache('sczh-mt-cache-v1');
    this.http = options.http ?? defaultMtHttpClient;
    this.config = options.config ?? loadMtConfig();
    this.freeCooldownMs = options.freeCooldownMs ?? 180_000;
    this.now = options.now ?? (() => Date.now());
  }

  getConfig(): MtConfig {
    return { ...this.config };
  }

  updateConfig(next: MtConfig): void {
    this.config = { ...next };
    this.freeCircuitOpenUntil = 0;
    saveMtConfig(this.config);
  }

  isFreeCircuitOpen(): boolean {
    return this.now() < this.freeCircuitOpenUntil;
  }

  isStoryTranslationEnabled(): boolean {
    return this.config.enabled && this.config.translateStories;
  }

  isVoiceTranslationEnabled(): boolean {
    return this.config.enabled && this.config.translateVoices;
  }

  async clearCache(): Promise<void> {
    this.voiceMemCache.clear();
    this.freeCircuitOpenUntil = 0;
    await this.cache.clear();
  }

  private formatEngineLabel(cfg: MtConfig, fallbackUsed: boolean): string {
    if (fallbackUsed || cfg.provider === 'free-google') {
      return '免费保底(Google)';
    }
    const preset = getMtPreset(cfg.provider);
    const shortName = preset.id === 'openai-compat' ? '自定义AI' : preset.id.toUpperCase();
    return cfg.model ? `${shortName}/${cfg.model}` : shortName;
  }

  private async runFreeWithCircuit(
    lines: readonly TranslateLineInput[],
    bypassCircuit: boolean,
  ): Promise<string[]> {
    if (!bypassCircuit && this.isFreeCircuitOpen()) {
      throw new Error('免费保底通道冷却中，稍后自动重试');
    }
    try {
      const outputs = await translateWithFreeGoogle({
        config: this.config,
        lines,
        http: this.http,
      });
      this.freeCircuitOpenUntil = 0;
      return outputs;
    } catch (err) {
      this.freeCircuitOpenUntil = this.now() + this.freeCooldownMs;
      throw err;
    }
  }

  private async runWithFallback(
    lines: readonly TranslateLineInput[],
    options: { bypassCircuit?: boolean } = {},
  ): Promise<{ outputs: string[]; engineLabel: string; usedFallback: boolean }> {
    const cfg = this.config;
    const preset = getMtPreset(cfg.provider);
    const bypassCircuit = Boolean(options.bypassCircuit);
    const canUsePrimary = cfg.provider === 'free-google' || !preset.requiresKey || Boolean(cfg.apiKey);

    if (cfg.provider === 'free-google') {
      const outputs = await this.runFreeWithCircuit(lines, bypassCircuit);
      return {
        outputs,
        engineLabel: this.formatEngineLabel(cfg, false),
        usedFallback: false,
      };
    }

    if (canUsePrimary) {
      try {
        const outputs = await dispatchProviderTranslate({
          config: cfg,
          lines,
          http: this.http,
        });
        return {
          outputs,
          engineLabel: this.formatEngineLabel(cfg, false),
          usedFallback: false,
        };
      } catch (primaryErr) {
        if (!cfg.fallbackToFree) {
          throw primaryErr;
        }
        const outputs = await this.runFreeWithCircuit(lines, bypassCircuit);
        return {
          outputs,
          engineLabel: this.formatEngineLabel(cfg, true),
          usedFallback: true,
        };
      }
    }

    if (cfg.fallbackToFree) {
      const outputs = await this.runFreeWithCircuit(lines, bypassCircuit);
      return {
        outputs,
        engineLabel: this.formatEngineLabel(cfg, true),
        usedFallback: true,
      };
    }

    throw new Error(`${preset.label} 尚未填写 API Key，且未开启免费保底`);
  }

  async translateStory(
    logicalPath: string,
    items: readonly StoryItem[],
  ): Promise<StoryMtResult | null> {
    if (!this.isStoryTranslationEnabled()) return null;

    const normPath = normalizeStoryPath(logicalPath);
    const lineSlots: Array<{ index: number; kind: 'text' | 'select'; input: TranslateLineInput }> = [];
    for (let i = 0; i < items.length; i++) {
      const item = items[i];
      if (!item || typeof item !== 'object') continue;
      if (typeof item.text === 'string' && item.text.trim()) {
        lineSlots.push({
          index: i,
          kind: 'text',
          input: { text: normalizeLookupText(item.text), speaker: item.speaker },
        });
      } else if (typeof item.select === 'string' && item.select.trim()) {
        lineSlots.push({
          index: i,
          kind: 'select',
          input: { text: normalizeLookupText(item.select) },
        });
      }
    }
    if (lineSlots.length === 0) return null;

    const contentHash = quickHash(
      `${this.config.provider}:${this.config.model}:${lineSlots.map((s) => s.input.text).join('\u0001')}`,
    );
    const cacheKey = `mt:story:${normPath}`;

    const cached = await this.cache.get<CachedStoryMtPayload>(cacheKey);
    if (cached && cached.hash === contentHash && cached.value) {
      return {
        texts: new Map(cached.value.texts),
        selects: new Map(cached.value.selects),
        engineLabel: cached.value.engineLabel,
        fromCache: true,
        usedFallback: cached.value.engineLabel.includes('免费保底'),
      };
    }

    const existing = this.inflightStories.get(cacheKey);
    if (existing) return existing;

    const job = (async (): Promise<StoryMtResult | null> => {
      const { outputs, engineLabel, usedFallback } = await this.runWithFallback(
        lineSlots.map((s) => s.input),
      );

      const texts = new Map<number, string>();
      const selects = new Map<number, string>();
      for (let i = 0; i < lineSlots.length; i++) {
        const slot = lineSlots[i];
        const translated = outputs[i]?.trim();
        if (!translated) continue;
        if (slot.kind === 'text') texts.set(slot.index, translated);
        else selects.set(slot.index, translated);
      }

      await this.cache.set<CachedStoryMtPayload>(cacheKey, contentHash, {
        texts: Array.from(texts.entries()),
        selects: Array.from(selects.entries()),
        engineLabel,
      });

      return { texts, selects, engineLabel, fromCache: false, usedFallback };
    })().finally(() => {
      this.inflightStories.delete(cacheKey);
    });

    this.inflightStories.set(cacheKey, job);
    return job;
  }

  async translateVoices(
    rawTexts: readonly string[],
    options: { budgetMs?: number } = {},
  ): Promise<Map<string, string>> {
    const result = new Map<string, string>();
    if (!this.isVoiceTranslationEnabled() || rawTexts.length === 0) return result;

    const unique: string[] = [];
    const seen = new Set<string>();
    for (const t of rawTexts) {
      const norm = normalizeLookupText(t);
      if (norm && !seen.has(norm)) {
        seen.add(norm);
        unique.push(norm);
      }
    }

    const needIdb: string[] = [];
    for (const norm of unique) {
      const memHit = this.voiceMemCache.get(norm);
      if (memHit) {
        result.set(norm, memHit);
      } else {
        needIdb.push(norm);
      }
    }

    const pending: string[] = [];
    if (needIdb.length > 0) {
      const cachedList = await Promise.all(
        needIdb.map((norm) =>
          this.cache.get<string>(`mt:voice:${quickHash(norm)}`).catch(() => null),
        ),
      );
      for (let i = 0; i < needIdb.length; i++) {
        const norm = needIdb[i];
        const cached = cachedList[i];
        if (cached && cached.value) {
          result.set(norm, cached.value);
          this.voiceMemCache.set(norm, cached.value);
        } else {
          pending.push(norm);
        }
      }
    }

    if (pending.length === 0) return result;
    if (this.config.provider === 'free-google' && this.isFreeCircuitOpen()) {
      return result;
    }

    // Limit single burst to 60 lines to keep API latency snappy
    const slice = pending.slice(0, 60);
    const netJob = (async (): Promise<Map<string, string>> => {
      const fresh = new Map<string, string>();
      const { outputs } = await this.runWithFallback(slice.map((t) => ({ text: t })));
      const writes: Promise<void>[] = [];
      for (let i = 0; i < slice.length; i++) {
        const norm = slice[i];
        const trans = outputs[i]?.trim();
        if (trans) {
          fresh.set(norm, trans);
          if (this.voiceMemCache.size >= 4000) this.voiceMemCache.clear();
          this.voiceMemCache.set(norm, trans);
          writes.push(
            this.cache.set<string>(`mt:voice:${quickHash(norm)}`, this.config.provider, trans),
          );
        }
      }
      await Promise.allSettled(writes);
      return fresh;
    })();

    const budgetMs = options.budgetMs;
    if (typeof budgetMs === 'number' && budgetMs > 0) {
      let timer: ReturnType<typeof setTimeout> | null = null;
      const timeoutToken = Symbol('voice-mt-budget');
      const raced = await Promise.race([
        netJob.catch(() => null),
        new Promise<typeof timeoutToken>((resolve) => {
          timer = setTimeout(() => resolve(timeoutToken), budgetMs);
        }),
      ]).finally(() => {
        if (timer !== null) clearTimeout(timer);
      });

      if (raced === timeoutToken) {
        // Let netJob finish silently in background so next visit hits cache instantly
        void netJob.catch(() => undefined);
        return result;
      }
      if (raced) {
        for (const [k, v] of raced) {
          result.set(k, v);
        }
      }
      return result;
    }

    const fresh = await netJob;
    for (const [k, v] of fresh) {
      result.set(k, v);
    }
    return result;
  }

  async testConnection(): Promise<TestConnectionResult> {
    const start = Date.now();
    try {
      const { outputs, engineLabel, usedFallback } = await this.runWithFallback(
        [{ text: 'プロデューサーさん、今日も一緒に頑張りましょうね！', speaker: '真乃' }],
        { bypassCircuit: true },
      );
      return {
        ok: true,
        engineLabel,
        sampleOutput: outputs[0],
        elapsedMs: Date.now() - start,
        usedFallback,
      };
    } catch (err) {
      return {
        ok: false,
        engineLabel: this.formatEngineLabel(this.config, false),
        elapsedMs: Date.now() - start,
        error: err instanceof Error ? err.message : String(err),
      };
    }
  }
}
