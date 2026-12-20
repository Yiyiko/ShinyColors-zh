import Papa from 'papaparse';
import { decodeCsvNewlines, encodeCsvNewlines, normalizeLookupText } from '../core/normalize';
import { type DataCache, IndexedDbCache } from '../data/cache-idb';

export type MypageVoiceCategory =
  | 'touch'
  | 'idol'
  | 'card'
  | 'cascolle'
  | 'casting'
  | 'birthday'
  | 'support'
  | 'prelude'
  | 'other';

export interface MypageCommentRecord {
  animation1: string;
  animation2: string;
  animation3: string;
  animation4: string;
  characterId: string;
  comment: string;
  commentType: string;
  id: string;
  lip: string;
  releasedConditionComment: string;
  speakerName: string;
  timePeriod: string;
  voice: string;
  voiceName: string;
  voiceType: string;
  category: MypageVoiceCategory;
  idolRoad: boolean;
  voicePath?: string;
  mypageConversationGroupId?: string;
}

export interface MypageIngestResult {
  added: number;
  updated: number;
  total: number;
  characterIds: string[];
}

export interface MypageStoreStats {
  total: number;
  characters: number;
  characterIds: string[];
  byCategory: Record<MypageVoiceCategory, number>;
}

export interface UntranslatedMypageCsvResult {
  totalCaptured: number;
  uniqueComments: number;
  alreadyTranslated: number;
  untranslatedCount: number;
  csv: string | null;
}

const IDOL_ROAD_CONDITION = 'アイドルロードを進行して獲得';
const PERSIST_DB_NAME = 'sczh-admin-mypage-v1';
const PERSIST_KEY = 'mypage-comments';

export function classifyMypageVoice(voice: string): MypageVoiceCategory {
  const v = String(voice ?? '').trim();
  if (!v) return 'other';
  if (/_(head|breast|belly)_/i.test(v)) return 'touch';
  if (/prelude/i.test(v)) return 'prelude';
  if (/casting/i.test(v)) return 'casting';
  if (/birthday/i.test(v)) return 'birthday';
  if (/support_idol/i.test(v)) return 'support';
  if (/^mypage_\d{10}_\d{3}$/i.test(v)) return 'cascolle';
  if (/^mypage_\d{10}_\d+_\d+$/i.test(v)) return 'card';
  if (/^mypage_\d{3}_\d{2}$/i.test(v)) return 'idol';
  return 'other';
}

export function deriveCharacterIdFromMypageVoice(voice: string): string {
  const v = String(voice ?? '').trim();
  const mDirect = v.match(/^mypage_(\d{3})_/i);
  if (mDirect) return String(Number(mDirect[1]));
  const mCasting = v.match(/^mypage_(?:casting|prelude)_voice_(\d{3})_/i);
  if (mCasting) return String(Number(mCasting[1]));
  const mCard = v.match(/^mypage_[12]\d{2}(\d{3})\d{4}_/i);
  if (mCard) return String(Number(mCard[1]));
  return '';
}

export function normalizeMypageCommentText(text: string): string {
  return normalizeLookupText(decodeCsvNewlines(text)).trim();
}

export function compactMypageCommentText(text: string): string {
  return normalizeMypageCommentText(text).replace(/[\s\u3000]+/g, '');
}

function asCleanStr(val: unknown): string {
  if (typeof val === 'string') return val.trim();
  if (typeof val === 'number' && Number.isFinite(val)) return String(val);
  return '';
}

function normalizeCharacterId(val: unknown): string {
  const id = asCleanStr(val);
  return /^\d+$/.test(id) ? String(Number(id)) : '';
}

function scoreRecordRichness(rec: MypageCommentRecord): number {
  let score = 0;
  const fields: Array<keyof MypageCommentRecord> = [
    'id',
    'characterId',
    'speakerName',
    'voiceName',
    'voiceType',
    'commentType',
    'timePeriod',
    'releasedConditionComment',
    'animation1',
    'animation2',
    'animation3',
    'animation4',
    'lip',
    'voicePath',
    'mypageConversationGroupId',
  ];
  for (const f of fields) {
    const v = rec[f];
    if (typeof v === 'string' && v.length > 0) score += 1;
  }
  if (rec.idolRoad) score += 1;
  return score;
}

export function pickRicherMypageRecord(
  existing: MypageCommentRecord,
  incoming: MypageCommentRecord,
): { merged: MypageCommentRecord; changed: boolean } {
  const existingScore = scoreRecordRichness(existing);
  const incomingScore = scoreRecordRichness(incoming);
  const primary = incomingScore > existingScore ? incoming : existing;
  const secondary = primary === incoming ? existing : incoming;

  const merged: MypageCommentRecord = {
    animation1: primary.animation1 || secondary.animation1,
    animation2: primary.animation2 || secondary.animation2,
    animation3: primary.animation3 || secondary.animation3,
    animation4: primary.animation4 || secondary.animation4,
    characterId: primary.characterId || secondary.characterId,
    comment: primary.comment || secondary.comment,
    commentType: primary.commentType || secondary.commentType,
    id: primary.id || secondary.id,
    lip: primary.lip || secondary.lip,
    releasedConditionComment: primary.idolRoad || secondary.idolRoad
      ? IDOL_ROAD_CONDITION
      : primary.releasedConditionComment || secondary.releasedConditionComment,
    speakerName: primary.speakerName || secondary.speakerName,
    timePeriod: primary.timePeriod || secondary.timePeriod,
    voice: primary.voice,
    voiceName: primary.voiceName || secondary.voiceName,
    voiceType: primary.voiceType || secondary.voiceType,
    category: primary.category !== 'other' ? primary.category : secondary.category,
    idolRoad: primary.idolRoad || secondary.idolRoad,
  };
  const voicePath = primary.voicePath || secondary.voicePath;
  const conversationId = primary.mypageConversationGroupId || secondary.mypageConversationGroupId;
  if (voicePath) merged.voicePath = voicePath;
  if (conversationId) merged.mypageConversationGroupId = conversationId;

  const changed = (Object.keys(merged) as Array<keyof MypageCommentRecord>)
    .some((key) => merged[key] !== existing[key]);
  return { merged, changed };
}

function buildRecordFromRaw(
  rec: Record<string, unknown>,
  inheritedCharId: string,
): MypageCommentRecord | null {
  const voice = asCleanStr(rec.voice);
  if (!voice || !/^mypage/i.test(voice)) return null;
  const rawComment = typeof rec.comment === 'string' ? rec.comment : '';
  if (!rawComment.trim()) return null;

  const characterId =
    normalizeCharacterId(rec.characterId) ||
    deriveCharacterIdFromMypageVoice(voice) ||
    inheritedCharId;
  const releasedConditionComment = asCleanStr(rec.releasedConditionComment);
  const idolRoad =
    releasedConditionComment === IDOL_ROAD_CONDITION || rec.idolRoad === true;
  // Preserve the optional fields in the reference JSON, but never store external/signed URLs.
  const voicePath = asCleanStr(rec.voicePath);
  const conversationId = asCleanStr(rec.mypageConversationGroupId);

  return {
    animation1: asCleanStr(rec.animation1),
    animation2: asCleanStr(rec.animation2),
    animation3: asCleanStr(rec.animation3),
    animation4: asCleanStr(rec.animation4),
    characterId,
    comment: rawComment,
    commentType: asCleanStr(rec.commentType),
    id: asCleanStr(rec.id),
    lip: asCleanStr(rec.lip),
    releasedConditionComment,
    speakerName: asCleanStr(rec.speakerName),
    timePeriod: asCleanStr(rec.timePeriod),
    voice,
    voiceName: asCleanStr(rec.voiceName),
    voiceType: asCleanStr(rec.voiceType),
    category: classifyMypageVoice(voice),
    idolRoad,
    ...(voicePath && !/^(?:[a-z][a-z\d+.-]*:|\/\/)|[?#]/i.test(voicePath) ? { voicePath } : {}),
    ...(conversationId ? { mypageConversationGroupId: conversationId } : {}),
  };
}

/**
 * Passively extracts official `mypage*` voice bubble records from any raw game API response
 * (e.g. Produce/Support idol detail, Idol Road, Home) without issuing extra requests.
 */
export function extractMypageCommentsFromPayload(
  payload: unknown,
  options: { maxDepth?: number; maxNodes?: number; maxEntries?: number } = {},
): MypageCommentRecord[] {
  if (!payload || typeof payload !== 'object') return [];

  const maxDepth = options.maxDepth ?? 10;
  const maxNodes = options.maxNodes ?? 6000;
  const maxEntries = options.maxEntries ?? 60_000;
  const seen = new WeakSet<object>();
  const byVoice = new Map<string, MypageCommentRecord>();
  let visited = 0;
  let inspected = 0;

  const walk = (node: unknown, depth: number, inheritedCharId: string): void => {
    if (!node || typeof node !== 'object' || depth > maxDepth || visited >= maxNodes || inspected >= maxEntries) return;
    if (seen.has(node)) return;
    seen.add(node);
    visited += 1;

    if (Array.isArray(node)) {
      for (const item of node) {
        if (visited >= maxNodes || inspected++ >= maxEntries) break;
        walk(item, depth + 1, inheritedCharId);
      }
      return;
    }

    const rec = node as Record<string, unknown>;
    const nextCharId = normalizeCharacterId(rec.characterId) || inheritedCharId;

    if (typeof rec.voice === 'string' && typeof rec.comment === 'string') {
      const built = buildRecordFromRaw(rec, nextCharId);
      if (built) {
        const prev = byVoice.get(built.voice);
        if (!prev) {
          byVoice.set(built.voice, built);
        } else {
          byVoice.set(built.voice, pickRicherMypageRecord(prev, built).merged);
        }
      }
    }

    for (const key of Object.keys(rec)) {
      if (visited >= maxNodes || inspected++ >= maxEntries) break;
      const child = rec[key];
      if (child && typeof child === 'object') {
        walk(child, depth + 1, nextCharId);
      }
    }
  };

  walk(payload, 0, '');
  return Array.from(byVoice.values());
}

export class MypageCommentStore {
  private records = new Map<string, MypageCommentRecord>();
  private cache: DataCache | null;
  private hydration: Promise<number> | null = null;
  private writes: Promise<void> = Promise.resolve();

  constructor(cache?: DataCache | null) {
    this.cache = cache === undefined ? new IndexedDbCache(PERSIST_DB_NAME) : cache;
  }

  async hydrate(): Promise<number> {
    if (!this.hydration) this.hydration = this.loadCachedRecords();
    await this.hydration;
    return this.records.size;
  }

  private async loadCachedRecords(): Promise<number> {
    if (!this.cache) return this.records.size;
    try {
      const entry = await this.cache.get<MypageCommentRecord[]>(PERSIST_KEY);
      if (Array.isArray(entry?.value)) {
        for (const raw of entry.value) {
          if (!raw || typeof raw !== 'object') continue;
          const item = buildRecordFromRaw(raw as unknown as Record<string, unknown>, '');
          if (!item) continue;
          const prev = this.records.get(item.voice);
          if (!prev) {
            this.records.set(item.voice, item);
          } else {
            this.records.set(item.voice, pickRicherMypageRecord(prev, item).merged);
          }
        }
      }
    } catch {
      // Non-fatal: continue with in-memory store
    }
    return this.records.size;
  }

  ingestPayload(_reqPath: string, payload: unknown): MypageIngestResult {
    const extracted = extractMypageCommentsFromPayload(payload);
    if (extracted.length === 0) {
      return { added: 0, updated: 0, total: this.records.size, characterIds: [] };
    }

    let added = 0;
    let updated = 0;
    const touchedChars = new Set<string>();

    for (const item of extracted) {
      const prev = this.records.get(item.voice);
      if (!prev) {
        this.records.set(item.voice, item);
        added += 1;
        if (item.characterId) touchedChars.add(item.characterId);
      } else {
        const { merged, changed } = pickRicherMypageRecord(prev, item);
        if (changed) {
          this.records.set(item.voice, merged);
          updated += 1;
          if (merged.characterId) touchedChars.add(merged.characterId);
        }
      }
    }

    if (added > 0 || updated > 0) {
      // Begin persisting immediately (no debounce window in which a refresh loses a capture).
      void this.flushPersist();
    }

    return {
      added,
      updated,
      total: this.records.size,
      characterIds: Array.from(touchedChars).sort((a, b) => Number(a) - Number(b)),
    };
  }

  getStats(): MypageStoreStats {
    const byCategory: Record<MypageVoiceCategory, number> = {
      touch: 0,
      idol: 0,
      card: 0,
      cascolle: 0,
      casting: 0,
      birthday: 0,
      support: 0,
      prelude: 0,
      other: 0,
    };
    const chars = new Set<string>();
    for (const rec of this.records.values()) {
      byCategory[rec.category] = (byCategory[rec.category] ?? 0) + 1;
      if (rec.characterId) chars.add(rec.characterId);
    }
    const characterIds = Array.from(chars).sort((a, b) => Number(a) - Number(b));
    return {
      total: this.records.size,
      characters: characterIds.length,
      characterIds,
      byCategory,
    };
  }

  exportAllRecords(): MypageCommentRecord[] {
    return Array.from(this.records.values()).sort((a, b) => {
      const ca = Number(a.characterId) || 9999;
      const cb = Number(b.characterId) || 9999;
      if (ca !== cb) return ca - cb;
      if (a.category !== b.category) return a.category.localeCompare(b.category);
      return a.voice.localeCompare(b.voice);
    });
  }

  exportJson(): string {
    return JSON.stringify(this.exportAllRecords(), null, 2);
  }

  exportUntranslatedCsv(
    existingExact: ReadonlySet<string>,
    existingCompact: ReadonlySet<string>,
  ): UntranslatedMypageCsvResult {
    const records = this.exportAllRecords();
    const seenComments = new Set<string>();
    const untranslatedRows: Array<{ text: string; trans: string }> = [];
    let alreadyTranslated = 0;

    for (const rec of records) {
      const norm = normalizeMypageCommentText(rec.comment);
      const compact = compactMypageCommentText(norm);
      if (!compact || seenComments.has(compact)) continue;
      seenComments.add(compact);
      if (existingExact.has(norm) || (compact && existingCompact.has(compact))) {
        alreadyTranslated += 1;
        continue;
      }

      untranslatedRows.push({
        text: encodeCsvNewlines(norm),
        trans: '',
      });
    }

    const csv =
      untranslatedRows.length > 0
        ? Papa.unparse(untranslatedRows, { columns: ['text', 'trans'], newline: '\n' }) + '\n'
        : null;

    return {
      totalCaptured: records.length,
      uniqueComments: seenComments.size,
      alreadyTranslated,
      untranslatedCount: untranslatedRows.length,
      csv,
    };
  }

  flushPersist(): Promise<void> {
    return this.enqueueWrite(async () => {
      // Merge any prior-session data before taking the snapshot to persist.
      await this.hydrate();
      if (!this.cache) return;
      const list = this.exportAllRecords();
      await this.cache.set(PERSIST_KEY, String(list.length), list);
    });
  }

  async clear(): Promise<void> {
    await this.hydrate();
    this.records.clear();
    await this.enqueueWrite(async () => { await this.cache?.delete(PERSIST_KEY); });
  }

  private enqueueWrite(task: () => Promise<void>): Promise<void> {
    // Serialize writes and deletes so an older async write cannot resurrect cleared records.
    this.writes = this.writes.then(task).catch(() => undefined);
    return this.writes;
  }
}
