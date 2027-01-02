import { getPageWindow } from '../boot/page-window';
import { normalizeLookupText } from '../core/normalize';
import { translateSpeaker } from '../core/story-matcher';
import type { TemplateTextMatcher } from '../core/template-matcher';
import type { DataRepository } from '../data/repository';
import type { StoryEditorStore } from '../dev/story-editor';
import type { RuntimeTranslator } from '../translate';
import { installApiQueueInterceptor } from './api-queue';
import type { HookContext, HookInstallResult } from './types';

export type HttpMethod = 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
export type ApiHandler = (body: Record<string, unknown>) => Promise<void> | void;

interface RegexRouteEntry {
  matcher: RegExp;
  handlers: ApiHandler[];
}

function compileRoutePattern(pattern: string): string | RegExp {
  if (!pattern.includes('{') && !pattern.includes('(') && !pattern.includes('\\?')) {
    return pattern;
  }
  const exp = pattern
    .replace(/\{num\}/g, '\\d+')
    .replace(/\{uuid\}/g, '[a-f\\d]{8}-([a-f\\d]{4}-){3}[a-f\\d]{12}');
  return new RegExp(`^${exp}$`);
}

export class ApiRouter {
  private exactRoutes: Record<HttpMethod, Map<string, ApiHandler[]>> = {
    GET: new Map(),
    POST: new Map(),
    PUT: new Map(),
    PATCH: new Map(),
    DELETE: new Map(),
  };

  private regexRoutes: Record<HttpMethod, RegexRouteEntry[]> = {
    GET: [],
    POST: [],
    PUT: [],
    PATCH: [],
    DELETE: [],
  };

  register(method: HttpMethod, patterns: string | readonly string[], handler: ApiHandler): void {
    const list = typeof patterns === 'string' ? [patterns] : patterns;
    for (const pat of list) {
      const compiled = compileRoutePattern(pat);
      if (typeof compiled === 'string') {
        const bucket = this.exactRoutes[method];
        const existing = bucket.get(compiled);
        if (existing) {
          existing.push(handler);
        } else {
          bucket.set(compiled, [handler]);
        }
      } else {
        this.regexRoutes[method].push({
          matcher: compiled,
          handlers: [handler],
        });
      }
    }
  }

  async dispatch(method: string, reqPath: string, body: unknown): Promise<number> {
    if (!body || typeof body !== 'object') return 0;
    const upper = method.toUpperCase() as HttpMethod;
    const exactBucket = this.exactRoutes[upper];
    const regexEntries = this.regexRoutes[upper];
    if (!exactBucket && (!regexEntries || regexEntries.length === 0)) return 0;

    let executed = 0;
    const exactHandlers = exactBucket?.get(reqPath);
    if (exactHandlers) {
      for (const fn of exactHandlers) {
        await fn(body as Record<string, unknown>);
        executed += 1;
      }
    }

    if (regexEntries && regexEntries.length > 0) {
      for (const entry of regexEntries) {
        if (!entry.matcher.test(reqPath)) continue;
        for (const fn of entry.handlers) {
          await fn(body as Record<string, unknown>);
          executed += 1;
        }
      }
    }
    return executed;
  }
}

function translateRewardContent(
  content: unknown,
  missionMatcher: TemplateTextMatcher,
  itemMatcher: TemplateTextMatcher,
): void {
  if (!content || typeof content !== 'object') return;
  const obj = content as Record<string, unknown>;
  if (!missionMatcher.translateField(obj, 'name')) {
    itemMatcher.translateField(obj, 'name');
  }
  if (!missionMatcher.translateField(obj, 'comment')) {
    itemMatcher.translateLinesField(obj, 'comment');
  }
}

function translateMissionList(
  list: unknown,
  missionMatcher: TemplateTextMatcher,
  itemMatcher: TemplateTextMatcher,
): void {
  if (!Array.isArray(list)) return;
  for (const entry of list) {
    const rec = entry as Record<string, unknown> | null;
    const mission = (rec?.mission ?? rec) as Record<string, unknown> | null;
    if (!mission || typeof mission !== 'object') continue;
    missionMatcher.translateField(mission, 'title');
    missionMatcher.translateField(mission, 'comment');
    missionMatcher.translateField(mission, 'afterAchievedComment');
    missionMatcher.translateField(mission, 'beforeAchievedComment');
    const reward = (mission.missionReward ?? mission.lectureMissionReward) as
      | { content?: unknown }
      | undefined;
    translateRewardContent(reward?.content, missionMatcher, itemMatcher);
  }
}

const JP_KANA_RE = /[\u3040-\u30ff]/;
const JP_KANA_GLOBAL_RE = /[\u3040-\u30ff]/g;
const QUOTED_JP_RE = /「([^」]+)」/g;
const ABILITY_SCENARIO_TAG_RE =
  /^([\s\S]+?)([（(])(G\.R\.A\.D\.|W\.I\.N\.G\.|S\.T\.E\.P\.|Landing Point|ファン感謝祭|say\s*"Halo"|トワコレ|パラコレ|マイコレ|Vo|Da|Vi|Me|SP)([）)])([＋+○◎]*)$/;
const ABILITY_RANK_SUFFIX_RE = /^([\s\S]+?)([＋+○◎]+)$/;
const SCENARIO_TAG_TRANSLATIONS: Record<string, string> = {
  ファン感謝祭: '粉丝感谢祭',
  トワコレ: 'TowaColle',
  パラコレ: 'ParaColle',
  マイコレ: 'MyColle',
};

function countKana(text: string): number {
  return (text.match(JP_KANA_GLOBAL_RE) ?? []).length;
}

/**
 * Translates skill/ability strings across two matchers without letting a partial
 * hit (e.g. grad-skill's bare `思い出` -> `回忆` rule) short-circuit a fuller match
 * from the other table.
 */
function translateBestText(
  raw: string,
  primary: TemplateTextMatcher,
  secondary?: TemplateTextMatcher,
): string {
  const p = primary.translate(raw);
  if (!secondary) return p;
  if (p === raw) return secondary.translate(raw);
  if (!JP_KANA_RE.test(p)) return p;

  let best = p;
  let bestKana = countKana(p);

  const s = secondary.translate(raw);
  if (s !== raw) {
    const sKana = countKana(s);
    if (sKana < bestKana || (!JP_KANA_RE.test(s) && sKana === 0)) {
      best = s;
      bestKana = sKana;
    }
  }

  if (bestKana > 0) {
    const chainedP = secondary.translate(p);
    if (chainedP !== p) {
      const cKana = countKana(chainedP);
      if (cKana < bestKana) {
        best = chainedP;
        bestKana = cKana;
      }
    }
  }

  if (bestKana > 0 && s !== raw) {
    const chainedS = primary.translate(s);
    if (chainedS !== s) {
      const cKana = countKana(chainedS);
      if (cKana < bestKana) {
        best = chainedS;
      }
    }
  }
  return best;
}

function translateBestField(
  obj: Record<string, unknown> | null | undefined,
  key: string,
  primary: TemplateTextMatcher,
  secondary?: TemplateTextMatcher,
): boolean {
  if (!obj || typeof obj[key] !== 'string') return false;
  const before = obj[key] as string;
  const after = translateBestText(before, primary, secondary);
  if (after !== before) {
    obj[key] = after;
    return true;
  }
  return false;
}

/**
 * Translates ability / know-how names including derived know-how variants that append
 * scenario tags like `(G.R.A.D.)`, `(W.I.N.G.)`, `(S.T.E.P.)`, `(say "Halo")` or
 * trailing rank marks (`＋`, `○`, `◎`) onto `type=text` dictionary entries.
 */
function translateAbilityNameText(
  raw: string,
  gradMatcher: TemplateTextMatcher,
  skillMatcher: TemplateTextMatcher,
): string {
  if (!raw || !raw.trim()) return raw;
  const direct = translateBestText(raw, gradMatcher, skillMatcher);
  if (direct !== raw && !JP_KANA_RE.test(direct)) return direct;

  let best = direct;
  let bestKana = countKana(direct);

  const tagMatch = ABILITY_SCENARIO_TAG_RE.exec(raw);
  if (tagMatch) {
    const [, base, openParen, tagBody, closeParen, rankSuffix] = tagMatch;
    const translatedBase = translateAbilityNameText(base, gradMatcher, skillMatcher);
    const translatedTag = SCENARIO_TAG_TRANSLATIONS[tagBody] ?? tagBody;
    const candidate = `${translatedBase}${openParen}${translatedTag}${closeParen}${rankSuffix}`;
    if (candidate !== raw) {
      const cKana = countKana(candidate);
      if (cKana < bestKana || (best === raw && candidate !== raw)) {
        best = candidate;
        bestKana = cKana;
      }
    }
  }

  if (bestKana > 0 || best === raw) {
    const rankMatch = ABILITY_RANK_SUFFIX_RE.exec(raw);
    if (rankMatch) {
      const [, base, rankSuffix] = rankMatch;
      const translatedBase = translateBestText(base, gradMatcher, skillMatcher);
      if (translatedBase !== base) {
        const candidate = `${translatedBase}${rankSuffix}`;
        const cKana = countKana(candidate);
        if (cKana < bestKana || (best === raw && candidate !== raw)) {
          best = candidate;
        }
      }
    }
  }

  return best;
}

function translateAbilityNameField(
  obj: Record<string, unknown> | null | undefined,
  key: string,
  gradMatcher: TemplateTextMatcher,
  skillMatcher: TemplateTextMatcher,
): boolean {
  if (!obj || typeof obj[key] !== 'string') return false;
  const before = obj[key] as string;
  const after = translateAbilityNameText(before, gradMatcher, skillMatcher);
  if (after !== before) {
    obj[key] = after;
    return true;
  }
  return false;
}

/**
 * Translates ability / know-how descriptions, translating quoted `「...」` ability
 * references (such as `※習得可能アビリティ「パーフェクトリィ」`) separately so
 * exact `type=text` ability names inside quotes still resolve cleanly.
 */
function translateAbilityDescriptionText(
  raw: string,
  gradMatcher: TemplateTextMatcher,
  skillMatcher: TemplateTextMatcher,
): string {
  if (!raw || !raw.trim()) return raw;
  const direct = translateBestText(raw, gradMatcher, skillMatcher);
  if (!JP_KANA_RE.test(direct)) return direct;
  if (!raw.includes('「') || !raw.includes('」')) return direct;

  let out = '';
  let cursor = 0;
  QUOTED_JP_RE.lastIndex = 0;
  let match: RegExpExecArray | null;
  while ((match = QUOTED_JP_RE.exec(raw)) !== null) {
    if (match.index > cursor) {
      out += translateBestText(raw.slice(cursor, match.index), gradMatcher, skillMatcher);
    }
    out += `「${translateAbilityNameText(match[1], gradMatcher, skillMatcher)}」`;
    cursor = match.index + match[0].length;
  }
  if (cursor < raw.length) {
    out += translateBestText(raw.slice(cursor), gradMatcher, skillMatcher);
  }
  return countKana(out) <= countKana(direct) ? out : direct;
}

function translateAbilityDescriptionField(
  obj: Record<string, unknown> | null | undefined,
  key: string,
  gradMatcher: TemplateTextMatcher,
  skillMatcher: TemplateTextMatcher,
): boolean {
  if (!obj || typeof obj[key] !== 'string') return false;
  const before = obj[key] as string;
  const after = translateAbilityDescriptionText(before, gradMatcher, skillMatcher);
  if (after !== before) {
    obj[key] = after;
    return true;
  }
  return false;
}

function translateAcquireOutsideChunk(
  chunk: string,
  gradMatcher: TemplateTextMatcher,
  skillMatcher: TemplateTextMatcher,
): string {
  if (!chunk) return chunk;
  const normalized = chunk.startsWith('を習得') ? `习得${chunk.slice(3)}` : chunk;
  if (!JP_KANA_RE.test(normalized)) return normalized;
  return normalized
    .split('、')
    .map((seg) => (seg ? translateBestText(seg, gradMatcher, skillMatcher) : seg))
    .join('、');
}

/**
 * Translates ability acquire/release comments clause-by-clause and inside `「...」`
 * quotes so greedy `$uk` templates cannot swallow across adjacent quoted ability names
 * and `type=text` ability names still match.
 */
function translateAcquireCommentText(
  raw: string,
  gradMatcher: TemplateTextMatcher,
  skillMatcher: TemplateTextMatcher,
): string {
  if (!raw || !raw.trim()) return raw;
  return raw
    .split('。')
    .map((part) => {
      if (!part) return part;
      if (!part.includes('「') || !part.includes('」')) {
        return translateBestText(part, gradMatcher, skillMatcher);
      }
      let out = '';
      let cursor = 0;
      QUOTED_JP_RE.lastIndex = 0;
      let match: RegExpExecArray | null;
      while ((match = QUOTED_JP_RE.exec(part)) !== null) {
        if (match.index > cursor) {
          out += translateAcquireOutsideChunk(part.slice(cursor, match.index), gradMatcher, skillMatcher);
        }
        out += `「${translateAbilityNameText(match[1], gradMatcher, skillMatcher)}」`;
        cursor = match.index + match[0].length;
      }
      if (cursor < part.length) {
        out += translateAcquireOutsideChunk(part.slice(cursor), gradMatcher, skillMatcher);
      }
      return out;
    })
    .join('。');
}

function translateSkillObject(
  obj: unknown,
  skillMatcher: TemplateTextMatcher,
  gradMatcher?: TemplateTextMatcher,
): void {
  if (!obj || typeof obj !== 'object') return;
  if (Array.isArray(obj)) {
    for (const item of obj) translateSkillObject(item, skillMatcher, gradMatcher);
    return;
  }
  const rec = obj as Record<string, unknown>;
  translateBestField(rec, 'name', skillMatcher, gradMatcher);
  translateBestField(rec, 'comment', skillMatcher, gradMatcher);
  skillMatcher.translateField(rec, 'releaseConditions');
  if (Array.isArray(rec.skillEffects)) {
    for (const eff of rec.skillEffects) {
      if (eff && typeof eff === 'object') {
        const effRec = eff as Record<string, unknown>;
        translateBestField(effRec, 'effectName', skillMatcher, gradMatcher);
        translateBestField(effRec, 'effectDescription', skillMatcher, gradMatcher);
      }
    }
  }
  if (Array.isArray(rec.skillDescriptions)) {
    for (let i = 0; i < rec.skillDescriptions.length; i++) {
      const desc = rec.skillDescriptions[i];
      if (typeof desc === 'string') {
        rec.skillDescriptions[i] = translateBestText(desc, skillMatcher, gradMatcher);
      } else if (desc && typeof desc === 'object') {
        translateBestField(desc as Record<string, unknown>, 'comment', skillMatcher, gradMatcher);
        translateBestField(desc as Record<string, unknown>, 'description', skillMatcher, gradMatcher);
      }
    }
  }
  if (rec.linkSkill) {
    translateSkillObject(rec.linkSkill, skillMatcher, gradMatcher);
  }
  if (rec.plusSkill) {
    translateSkillObject(rec.plusSkill, skillMatcher, gradMatcher);
  }
  if (Array.isArray(rec.refrainSkills)) {
    for (const r of rec.refrainSkills) {
      translateSkillObject(r, skillMatcher, gradMatcher);
    }
  }
  if (rec.growthSkill && typeof rec.growthSkill === 'object') {
    const gs = rec.growthSkill as Record<string, unknown>;
    translateBestField(gs, 'name', skillMatcher, gradMatcher);
    if (Array.isArray(gs.levels)) {
      for (const lvl of gs.levels) {
        translateSkillObject(lvl, skillMatcher, gradMatcher);
      }
    }
  }
}

function translateAbilityObject(
  obj: unknown,
  gradMatcher: TemplateTextMatcher,
  skillMatcher: TemplateTextMatcher,
): void {
  if (!obj || typeof obj !== 'object') return;
  if (Array.isArray(obj)) {
    for (const item of obj) translateAbilityObject(item, gradMatcher, skillMatcher);
    return;
  }
  const rec = obj as Record<string, unknown>;
  if (rec.ability && typeof rec.ability === 'object') {
    translateAbilityObject(rec.ability, gradMatcher, skillMatcher);
  }
  translateAbilityNameField(rec, 'name', gradMatcher, skillMatcher);
  translateAbilityDescriptionField(rec, 'comment', gradMatcher, skillMatcher);
  for (const field of ['acquireComment', 'releaseComment'] as const) {
    if (typeof rec[field] === 'string' && rec[field]) {
      const next = translateAcquireCommentText(rec[field] as string, gradMatcher, skillMatcher);
      if (next !== rec[field]) rec[field] = next;
    }
  }
  if (Array.isArray(rec.produceAbilityAcquireConditionComments)) {
    for (const cond of rec.produceAbilityAcquireConditionComments) {
      if (cond && typeof cond === 'object') {
        translateAbilityNameField(cond as Record<string, unknown>, 'name', gradMatcher, skillMatcher);
      }
    }
  }
  if (Array.isArray(rec.skillEffects)) {
    for (const eff of rec.skillEffects) {
      if (eff && typeof eff === 'object') {
        const effRec = eff as Record<string, unknown>;
        translateBestField(effRec, 'effectName', gradMatcher, skillMatcher);
        translateBestField(effRec, 'effectDescription', gradMatcher, skillMatcher);
      }
    }
  }
}

function translateProduceGrowthObject(
  pg: unknown,
  skillMatcher: TemplateTextMatcher,
  gradMatcher: TemplateTextMatcher,
): void {
  if (!pg || typeof pg !== 'object') return;
  const rec = pg as Record<string, unknown>;
  translateAbilityNameField(rec, 'name', gradMatcher, skillMatcher);
  translateSkillObject(rec.activeSkill, skillMatcher, gradMatcher);
  translateSkillObject(rec.passiveSkill, skillMatcher, gradMatcher);
  translateAbilityObject(rec.ability, gradMatcher, skillMatcher);
}

function translateGrowthList(
  list: unknown,
  skillMatcher: TemplateTextMatcher,
  gradMatcher: TemplateTextMatcher,
): void {
  if (!Array.isArray(list)) return;
  for (const g of list) {
    const pg = (g as { produceGrowth?: Record<string, unknown> } | null)?.produceGrowth;
    translateProduceGrowthObject(pg, skillMatcher, gradMatcher);
  }
}

function translateIndividualityObject(
  ind: unknown,
  gradMatcher: TemplateTextMatcher,
  skillMatcher: TemplateTextMatcher,
): void {
  if (!ind || typeof ind !== 'object') return;
  const rec = ind as Record<string, unknown>;
  translateAbilityNameField(rec, 'name', gradMatcher, skillMatcher);
  translateAbilityDescriptionField(rec, 'description', gradMatcher, skillMatcher);
  translateSkillObject(rec.activeSkill, skillMatcher, gradMatcher);
  translateSkillObject(rec.passiveSkill, skillMatcher, gradMatcher);
  translateAbilityObject(rec.ability, gradMatcher, skillMatcher);
  if (rec.growth && typeof rec.growth === 'object') {
    translateProduceGrowthObject(rec.growth, skillMatcher, gradMatcher);
  }
}

function translateKnowHowBookIndividualityEntry(
  entry: unknown,
  gradMatcher: TemplateTextMatcher,
  skillMatcher: TemplateTextMatcher,
): void {
  if (!entry || typeof entry !== 'object') return;
  translateIndividualityObject(
    (entry as { individuality?: unknown }).individuality,
    gradMatcher,
    skillMatcher,
  );
}

function translateKnowHowBookObject(
  book: unknown,
  gradMatcher: TemplateTextMatcher,
  skillMatcher: TemplateTextMatcher,
): void {
  if (!book || typeof book !== 'object') return;
  const entries = (book as { userKnowHowBookIndividualities?: unknown })
    .userKnowHowBookIndividualities;
  if (!Array.isArray(entries)) return;
  for (const entry of entries) {
    translateKnowHowBookIndividualityEntry(entry, gradMatcher, skillMatcher);
  }
}

function translateKnowHowBooks(
  books: unknown,
  gradMatcher: TemplateTextMatcher,
  skillMatcher: TemplateTextMatcher,
): void {
  if (!Array.isArray(books)) return;
  for (const book of books) {
    translateKnowHowBookObject(book, gradMatcher, skillMatcher);
  }
}

function translateSkillPanels(
  panels: unknown,
  skillMatcher: TemplateTextMatcher,
  gradMatcher?: TemplateTextMatcher,
): void {
  if (!Array.isArray(panels)) return;
  for (const panel of panels) {
    if (!panel || typeof panel !== 'object') continue;
    const rec = panel as Record<string, unknown>;
    skillMatcher.translateField(rec, 'releaseConditions');
    translateSkillObject(rec.passiveSkills, skillMatcher, gradMatcher);
    translateSkillObject(rec.quickSkills, skillMatcher, gradMatcher);
    translateSkillObject(rec.skill, skillMatcher, gradMatcher);
    translateSkillObject(rec.concertActiveSkill, skillMatcher, gradMatcher);
    if (Array.isArray(rec.activeSkills)) {
      rec.activeSkills.forEach((s) => translateSkillObject(s, skillMatcher, gradMatcher));
    }
    if (rec.ability) {
      if (gradMatcher) {
        translateAbilityObject(rec.ability, gradMatcher, skillMatcher);
      } else {
        translateSkillObject(rec.ability, skillMatcher);
      }
    }
  }
}

export function registerDefaultApiRoutes(
  router: ApiRouter,
  repo: DataRepository,
  editor?: StoryEditorStore,
  translator?: RuntimeTranslator,
): void {
  // 1. Missions
  const handleMissions: ApiHandler = async (data) => {
    const [missionMatcher, itemMatcher] = await Promise.all([
      repo.getTemplateMatcher('data/etc/mission.csv'),
      repo.getTemplateMatcher('data/etc/item.csv'),
    ]);
    translateMissionList(data.dailyUserMissions, missionMatcher, itemMatcher);
    translateMissionList(data.weeklyUserMissions, missionMatcher, itemMatcher);
    translateMissionList(data.normalUserMissions, missionMatcher, itemMatcher);
    translateMissionList(data.specialUserMissions, missionMatcher, itemMatcher);
    translateMissionList(data.reportUserMissions, missionMatcher, itemMatcher);
    translateMissionList(data.lectureMissions, missionMatcher, itemMatcher);
    translateMissionList(data.fesMatchRankingUserMissions, missionMatcher, itemMatcher);
    translateMissionList(data.pointUserMissions, missionMatcher, itemMatcher);
    translateMissionList(data.lapUserMissions, missionMatcher, itemMatcher);
    translateMissionList(data.best_scoreUserMissions, missionMatcher, itemMatcher);
    if (Array.isArray(data.eventUserMissions)) {
      for (const grp of data.eventUserMissions) {
        translateMissionList((grp as { userMissions?: unknown })?.userMissions, missionMatcher, itemMatcher);
      }
    }
    // myPage beginnerMission, userRecommendedMission & producerDesk.messages
    const beginner = data.beginnerMission as Record<string, unknown> | undefined;
    if (beginner) {
      if (beginner.clearedLectureMission) {
        translateMissionList([beginner.clearedLectureMission], missionMatcher, itemMatcher);
      }
      if (beginner.progressLectureMission) {
        translateMissionList([beginner.progressLectureMission], missionMatcher, itemMatcher);
      }
    }
    const recMission = (data.userRecommendedMission as { mission?: unknown } | undefined)?.mission;
    if (recMission) {
      translateMissionList([recMission], missionMatcher, itemMatcher);
    }
    const desk = data.producerDesk as { messages?: unknown } | undefined;
    if (Array.isArray(desk?.messages)) {
      for (let i = 0; i < desk.messages.length; i++) {
        if (typeof desk.messages[i] === 'string') {
          desk.messages[i] = missionMatcher.translate(desk.messages[i] as string);
        }
      }
    }
    if (Array.isArray(data.progresses)) {
      for (const p of data.progresses) {
        if (p && typeof p === 'object') {
          missionMatcher.translateField(p as Record<string, unknown>, 'title');
          missionMatcher.translateField(p as Record<string, unknown>, 'comment');
        }
      }
    }
  };

  router.register('GET', ['userMissions', 'userBeginnerMissions/top', 'idolRoads/top'], handleMissions);
  router.register(
    'POST',
    ['myPage', 'userLectureMissions/{num}/actions/receive', 'producerDesk/top'],
    handleMissions,
  );

  // 2. Items & Shops
  const ITEM_SUBKEYS = [
    'produceItem',
    'recoveryItem',
    'exchangeItem',
    'lotteryTicket',
    'evolutionItem',
    'gashaTicket',
    'scoutTicket',
    'enhancementItem',
  ];

  const handleItems: ApiHandler = async (data) => {
    const itemMatcher = await repo.getTemplateMatcher('data/etc/item.csv');
    const list = Array.isArray(data)
      ? data
      : Array.isArray(data.userProduceItems)
        ? data.userProduceItems
        : null;
    if (list) {
      for (const row of list) {
        if (!row || typeof row !== 'object') continue;
        const rec = row as Record<string, unknown>;
        for (const sub of ITEM_SUBKEYS) {
          if (rec[sub] && typeof rec[sub] === 'object') {
            itemMatcher.translateField(rec[sub] as Record<string, unknown>, 'name');
            itemMatcher.translateLinesField(rec[sub] as Record<string, unknown>, 'comment');
            break;
          }
        }
        if (rec.content && typeof rec.content === 'object') {
          itemMatcher.translateField(rec.content as Record<string, unknown>, 'name');
        }
        itemMatcher.translateField(rec, 'note');
      }
    }

    const translateShops = (shops: unknown) => {
      if (!Array.isArray(shops)) return;
      for (const s of shops) {
        const shop = ((s as Record<string, unknown>)?.userShop ?? s) as Record<string, unknown>;
        if (!Array.isArray(shop?.shopMerchandises)) continue;
        for (const m of shop.shopMerchandises) {
          if (!m || typeof m !== 'object') continue;
          const merch = m as Record<string, unknown>;
          itemMatcher.translateField(merch, 'title');
          itemMatcher.translateField(merch, 'shopTitle');
          itemMatcher.translateLinesField(merch, 'comment');
        }
      }
    };
    translateShops(data.userShops);
    translateShops(data.userEventShops);
  };

  router.register(
    'GET',
    [
      'userShops',
      'userIdolPieceShops',
      'userRecoveryItems',
      'userProduceItems',
      'userExchangeItems',
      'userLotteryTickets',
      'userEvolutionItems',
      'userGashaTickets',
      'userScoutTickets',
      'userEnhancementItems',
      'userPresents\\?limit={num}',
      'userPresentHistories\\?limit={num}',
    ],
    handleItems,
  );
  router.register('POST', ['produces/{num}/actions/ready'], handleItems);

  // 3. Skills (skill.csv + etc/grad-skill.csv)
  const translateIdolSkills = (
    idol: unknown,
    skillMatcher: TemplateTextMatcher,
    gradMatcher: TemplateTextMatcher,
  ): void => {
    if (!idol || typeof idol !== 'object') return;
    const rec = idol as Record<string, unknown>;
    translateSkillPanels(rec.skillPanels, skillMatcher, gradMatcher);
    translateSkillObject(rec.memoryAppeals, skillMatcher, gradMatcher);
    translateSkillObject(rec.activeSkills, skillMatcher, gradMatcher);
    translateSkillObject(rec.passiveSkills, skillMatcher, gradMatcher);
    translateSkillObject(rec.quickSkills, skillMatcher, gradMatcher);
    translateAbilityObject(rec.abilities, gradMatcher, skillMatcher);
  };

  const translateSupportIdolSkills = (
    spt: unknown,
    skillMatcher: TemplateTextMatcher,
    gradMatcher: TemplateTextMatcher,
  ): void => {
    if (!spt || typeof spt !== 'object') return;
    const rec = spt as Record<string, unknown>;
    translateSkillPanels(rec.skillPanels, skillMatcher, gradMatcher);
    const activeWrap = rec.supportIdolActiveSkill as { activeSkills?: unknown } | undefined;
    if (activeWrap?.activeSkills) {
      translateSkillObject(activeWrap.activeSkills, skillMatcher, gradMatcher);
    }
    translateSkillObject(rec.activeSkills, skillMatcher, gradMatcher);
    translateSkillObject(rec.passiveSkills, skillMatcher, gradMatcher);
    translateSkillObject(rec.quickSkills, skillMatcher, gradMatcher);
    translateAbilityObject(rec.abilities, gradMatcher, skillMatcher);
  };

  const translateFesIdolSkills = (
    fesIdol: unknown,
    skillMatcher: TemplateTextMatcher,
    gradMatcher: TemplateTextMatcher,
  ): void => {
    if (!fesIdol || typeof fesIdol !== 'object') return;
    const rec = fesIdol as Record<string, unknown>;
    translateSkillObject(rec.activeSkills, skillMatcher, gradMatcher);
    translateSkillObject(rec.memoryAppeal, skillMatcher, gradMatcher);
    translateSkillObject(rec.passiveSkills, skillMatcher, gradMatcher);
    translateSkillObject(rec.quickSkills, skillMatcher, gradMatcher);
    translateSkillObject(rec.fesConcertPassiveSkills, skillMatcher, gradMatcher);
    translateAbilityObject(rec.abilities, gradMatcher, skillMatcher);
    translateAbilityObject(rec.concertAbilities, gradMatcher, skillMatcher);
    translateAbilityObject(rec.userFesIdolAbilities, gradMatcher, skillMatcher);
    translateIdolSkills(rec.idol, skillMatcher, gradMatcher);
    if (Array.isArray(rec.userFesSupportIdols)) {
      for (const s of rec.userFesSupportIdols) {
        translateSupportIdolSkills((s as { supportIdol?: unknown })?.supportIdol, skillMatcher, gradMatcher);
      }
    }
  };

  const translateProduceIdolSkills = (
    prodIdol: unknown,
    skillMatcher: TemplateTextMatcher,
    gradMatcher: TemplateTextMatcher,
  ): void => {
    if (!prodIdol || typeof prodIdol !== 'object') return;
    const rec = prodIdol as Record<string, unknown>;
    translateSkillObject(rec.activeSkills, skillMatcher, gradMatcher);
    translateSkillObject(rec.passiveSkills, skillMatcher, gradMatcher);
    translateSkillObject(rec.quickSkills, skillMatcher, gradMatcher);
    translateSkillObject(rec.limitBreaks, skillMatcher, gradMatcher);
    translateSkillObject(rec.memoryAppeal, skillMatcher, gradMatcher);
    translateAbilityObject(rec.abilities, gradMatcher, skillMatcher);
    translateAbilityObject(rec.concertAbilities, gradMatcher, skillMatcher);
    translateSkillPanels(rec.skillPanels, skillMatcher, gradMatcher);
    translateIdolSkills((rec.userIdol as { idol?: unknown } | undefined)?.idol, skillMatcher, gradMatcher);
  };

  const translateAuditionReward = (
    aud: unknown,
    skillMatcher: TemplateTextMatcher,
    gradMatcher: TemplateTextMatcher,
  ): void => {
    const reward = (aud as { clearReward?: Record<string, unknown> } | null)?.clearReward;
    if (!reward || typeof reward !== 'object') return;
    translateAbilityNameField(reward, 'name', gradMatcher, skillMatcher);
    translateSkillObject(reward.activeSkill, skillMatcher, gradMatcher);
    translateSkillObject(reward.passiveSkill, skillMatcher, gradMatcher);
    translateAbilityObject(reward.ability, gradMatcher, skillMatcher);
  };

  const translateAuditionRewards = (
    auditions: unknown,
    skillMatcher: TemplateTextMatcher,
    gradMatcher: TemplateTextMatcher,
  ): void => {
    if (!Array.isArray(auditions)) return;
    for (const aud of auditions) {
      translateAuditionReward(aud, skillMatcher, gradMatcher);
    }
  };

  const translateDeckMembersSkills = (
    members: unknown,
    skillMatcher: TemplateTextMatcher,
    gradMatcher: TemplateTextMatcher,
  ): void => {
    if (!Array.isArray(members)) return;
    for (const m of members) {
      if (!m || typeof m !== 'object') continue;
      const rec = m as Record<string, unknown>;
      translateFesIdolSkills(rec.userFesIdol, skillMatcher, gradMatcher);
      translateSupportIdolSkills(
        (rec.userFightSupportIdol as { supportIdol?: unknown } | undefined)?.supportIdol,
        skillMatcher,
        gradMatcher,
      );
    }
  };

  const applySkillsPayload = (
    data: Record<string, unknown>,
    skillMatcher: TemplateTextMatcher,
    gradMatcher: TemplateTextMatcher,
  ): void => {
    translateIdolSkills(data.idol, skillMatcher, gradMatcher);
    translateSupportIdolSkills(data.supportIdol, skillMatcher, gradMatcher);
    translateSupportIdolSkills(
      (data.userSupportIdol as { supportIdol?: unknown } | undefined)?.supportIdol,
      skillMatcher,
      gradMatcher,
    );
    if (Array.isArray(data.userIdols)) {
      for (const item of data.userIdols) {
        translateIdolSkills((item as { idol?: unknown })?.idol, skillMatcher, gradMatcher);
      }
    }
    if (Array.isArray(data.userSupportIdols)) {
      for (const item of data.userSupportIdols) {
        translateSupportIdolSkills((item as { supportIdol?: unknown })?.supportIdol, skillMatcher, gradMatcher);
      }
    }
    translateSkillPanels(data.skillPanels, skillMatcher, gradMatcher);
    translateSkillObject(data.activeSkills, skillMatcher, gradMatcher);
    translateSkillObject(data.passiveSkills, skillMatcher, gradMatcher);
    translateSkillObject(data.quickSkills, skillMatcher, gradMatcher);
    translateSkillObject(data.fanActiveSkills, skillMatcher, gradMatcher);
    translateSkillObject(data.feverActiveSkill, skillMatcher, gradMatcher);
    translateAbilityObject(data.abilities, gradMatcher, skillMatcher);
    translateAbilityObject(data.userProduceAbilities, gradMatcher, skillMatcher);
    translateAbilityObject(data.produceAbilities, gradMatcher, skillMatcher);
    if (data.concertEvent && typeof data.concertEvent === 'object') {
      translateAbilityObject(
        (data.concertEvent as { abilities?: unknown }).abilities,
        gradMatcher,
        skillMatcher,
      );
    }
    if (Array.isArray(data.produceEvents)) {
      for (const ev of data.produceEvents) {
        if (ev && typeof ev === 'object') {
          translateAbilityObject(
            (ev as { abilities?: unknown }).abilities,
            gradMatcher,
            skillMatcher,
          );
        }
      }
    }

    translateFesIdolSkills(data.userFesIdol, skillMatcher, gradMatcher);
    if (Array.isArray(data.userFesIdols)) {
      for (const fi of data.userFesIdols) {
        translateFesIdolSkills(fi, skillMatcher, gradMatcher);
      }
    }

    translateProduceIdolSkills(data.userProduceIdol, skillMatcher, gradMatcher);
    if (Array.isArray(data.userProduceSupportIdols)) {
      for (const ps of data.userProduceSupportIdols) {
        if (!ps || typeof ps !== 'object') continue;
        const rec = ps as Record<string, unknown>;
        translateSkillObject(rec.activeSkill, skillMatcher, gradMatcher);
        translateSkillPanels(rec.skillPanels, skillMatcher, gradMatcher);
        translateSupportIdolSkills(
          (rec.userSupportIdol as { supportIdol?: unknown } | undefined)?.supportIdol,
          skillMatcher,
          gradMatcher,
        );
      }
    }
    if (Array.isArray(data.userProduceLimitedSkills)) {
      for (const lim of data.userProduceLimitedSkills) {
        if (!lim || typeof lim !== 'object') continue;
        const rec = lim as Record<string, unknown>;
        translateSkillObject(rec, skillMatcher, gradMatcher);
        translateSkillObject(rec.skill, skillMatcher, gradMatcher);
        translateSkillObject(rec.limitedSkill, skillMatcher, gradMatcher);
        translateSkillObject(rec.activeSkill, skillMatcher, gradMatcher);
        translateSkillObject(rec.passiveSkill, skillMatcher, gradMatcher);
        translateSkillObject(rec.passiveSkills, skillMatcher, gradMatcher);
        translateAbilityObject(rec.ability, gradMatcher, skillMatcher);
      }
    }
    translateGrowthList(data.userProduceGrowths, skillMatcher, gradMatcher);
    translateProduceGrowthObject(data.releasedProduceGrowth, skillMatcher, gradMatcher);
    if (Array.isArray(data.userProduceAreas)) {
      for (const area of data.userProduceAreas) {
        if (area && typeof area === 'object') {
          translateGrowthList(
            (area as { userProduceGrowths?: unknown }).userProduceGrowths,
            skillMatcher,
            gradMatcher,
          );
        }
      }
    }
    translateIndividualityObject(data.individuality, gradMatcher, skillMatcher);
    if (Array.isArray(data.individualities)) {
      for (const ind of data.individualities) {
        translateIndividualityObject(ind, gradMatcher, skillMatcher);
      }
    }
    if (Array.isArray(data.availableIndividualities)) {
      for (const ind of data.availableIndividualities) {
        translateIndividualityObject(ind, gradMatcher, skillMatcher);
      }
    }
    translateKnowHowBookObject(data.userKnowHowBook, gradMatcher, skillMatcher);
    translateKnowHowBooks(data.userKnowHowBooks, gradMatcher, skillMatcher);
    translateKnowHowBookIndividualityEntry(
      data.userKnowHowBookIndividuality,
      gradMatcher,
      skillMatcher,
    );
    if (Array.isArray(data.userKnowHowBookIndividualityHistories)) {
      for (const hist of data.userKnowHowBookIndividualityHistories) {
        translateKnowHowBookIndividualityEntry(hist, gradMatcher, skillMatcher);
      }
    }
    if (Array.isArray(data.userKnowHowBookHistories)) {
      for (const hist of data.userKnowHowBookHistories) {
        const books = (hist as { userKnowHowBookHistoryBooks?: unknown } | null)
          ?.userKnowHowBookHistoryBooks;
        if (Array.isArray(books)) {
          for (const item of books) {
            translateKnowHowBookObject(
              (item as { userKnowHowBook?: unknown } | null)?.userKnowHowBook,
              gradMatcher,
              skillMatcher,
            );
          }
        }
      }
    }
    if (Array.isArray(data.userKnowHowBookPresets)) {
      for (const preset of data.userKnowHowBookPresets) {
        if (preset && typeof preset === 'object') {
          const rec = preset as {
            userKnowHowBooks?: unknown;
            userKnowHowBookPresetBooks?: unknown;
          };
          translateKnowHowBooks(rec.userKnowHowBooks, gradMatcher, skillMatcher);
          if (Array.isArray(rec.userKnowHowBookPresetBooks)) {
            for (const item of rec.userKnowHowBookPresetBooks) {
              translateKnowHowBookObject(
                (item as { userKnowHowBook?: unknown } | null)?.userKnowHowBook,
                gradMatcher,
                skillMatcher,
              );
            }
          }
        }
      }
    }
    if (data.knowHowBookPacking && typeof data.knowHowBookPacking === 'object') {
      const packingEntries = (
        data.knowHowBookPacking as { knowHowBookPackingIndividualities?: unknown }
      ).knowHowBookPackingIndividualities;
      if (Array.isArray(packingEntries)) {
        for (const item of packingEntries) {
          translateKnowHowBookIndividualityEntry(item, gradMatcher, skillMatcher);
        }
      }
    }
    translateAuditionReward(data.produceAudition, skillMatcher, gradMatcher);
    translateAuditionReward(data.produceConcert, skillMatcher, gradMatcher);
    translateAuditionRewards(data.produceAuditions, skillMatcher, gradMatcher);
    if (Array.isArray(data.produceAuditionSchedules)) {
      for (const sch of data.produceAuditionSchedules) {
        translateAuditionRewards(
          (sch as { produceAuditions?: unknown })?.produceAuditions,
          skillMatcher,
          gradMatcher,
        );
      }
    }
    translateDeckMembersSkills(
      (data.userFesDeck as { userFesDeckMembers?: unknown } | undefined)?.userFesDeckMembers,
      skillMatcher,
      gradMatcher,
    );
    translateDeckMembersSkills(
      (data.userFesEventDeck as { userFesEventDeckMembers?: unknown } | undefined)
        ?.userFesEventDeckMembers,
      skillMatcher,
      gradMatcher,
    );
    translateDeckMembersSkills(
      (data.userRaidDeck as { userRaidDeckMembers?: unknown } | undefined)?.userRaidDeckMembers,
      skillMatcher,
      gradMatcher,
    );
    if (Array.isArray(data.userJointFesDecks)) {
      for (const deck of data.userJointFesDecks) {
        translateDeckMembersSkills(
          (deck as { userFesDeckMembers?: unknown })?.userFesDeckMembers,
          skillMatcher,
          gradMatcher,
        );
      }
    }
  };

  const handleSkills: ApiHandler = async (data) => {
    const [skillMatcher, gradMatcher] = await Promise.all([
      repo.getTemplateMatcher('data/skill.csv'),
      repo.getTemplateMatcher('data/etc/grad-skill.csv'),
    ]);

    if (Array.isArray(data)) {
      for (const item of data) {
        if (!item || typeof item !== 'object') continue;
        const rec = item as Record<string, unknown>;
        translateIdolSkills(rec.idol, skillMatcher, gradMatcher);
        translateSupportIdolSkills(rec.supportIdol, skillMatcher, gradMatcher);
      }
      return;
    }

    applySkillsPayload(data, skillMatcher, gradMatcher);

    if (typeof data.gameData === 'string' && data.gameData.trim().startsWith('{')) {
      try {
        const parsed = JSON.parse(data.gameData) as Record<string, unknown>;
        if (parsed && typeof parsed === 'object') {
          applySkillsPayload(parsed, skillMatcher, gradMatcher);
          data.gameData = JSON.stringify(parsed);
        }
      } catch {
        // Leave non-JSON gameData untouched
      }
    }
  };

  router.register(
    'GET',
    [
      'userIdols',
      'v2/userIdols',
      'userIdols/{num}',
      'userIdols/statusMax',
      'userReserveIdols/userIdol/{num}',
      'userSupportIdols/{num}',
      'userSupportIdols/statusMax',
      'v2/userSupportIdols',
      'userReserveSupportIdols/userSupportIdol/{num}',
      'userProduce(Teaching)?Idols/{num}',
      'userProduceTeachingIdol',
      'userProduce(Teaching)?SupportIdols/{num}',
      'userFesIdols',
      'userFesIdols/{num}',
      'earthUsers/{uuid}/userFesIdols/{num}',
      'userProduces',
      'userProduces/skillPanels',
      'userProduceTeachings/skillPanels',
      'userProduces/growths',
      'userProduceAbilities',
      'userProduceAreas',
      'userKnowHowBooks',
      'userKnowHowBooks/{num}',
      'userKnowHowBooks/actions/detailIndividuality\\?.*',
      'userKnowHowBookPresets',
      'knowHowBookPackings/{num}',
      'userDecks/{num}/userKnowHowBooks',
      'userDecks/{num}/userKnowHowBooks/recommend',
      'produces/{num}/decks',
      'fes(Match)?Concert/actions/resume',
      'poker/produceDecks(\\?.*)?',
      'poker/fesDecks',
      'v2/userJointFesDecks',
    ],
    handleSkills,
  );
  router.register(
    'POST',
    [
      'userProduceAreas',
      'userProduceAbilities',
      'userProduceAbilities/{num}',
      'userProduce(Teaching)?s/skillPanels/{num}',
      'userProduces/limitedSkills/{num}',
      'userProduces/growths',
      'userProduces/growths/{num}',
      'userProduceKnowHowBooks',
      'userKnowHowBookHistories',
      'userKnowHowBooks/actions/(redraw|add|delete)Individuality',
      'produces/actions/(resume|next|act|endWeek|result|finish|individualitiesRedraw)',
      'produceTeachings/resume',
      'produces/auditions/autoFinish',
      'produces/concerts/autoFinish',
      'produces/({num}/audition|concert)/actions/(start|finish)',
      'produceTeachings/(auditions|concerts)/start',
      'produces/{num}/actions/ready',
      'fes(Match|Raid|Tower)?Concert/actions/start',
      'fes(Match)?Concert/actions/resume',
    ],
    handleSkills,
  );
  router.register('PUT', ['userProduces/growths'], handleSkills);
  router.register(
    'PATCH',
    ['poker/produceDecks/{num}', 'userProduces/releasedSkills', 'userKnowHowBooks/{num}'],
    handleSkills,
  );

  // 4. Album & Event Titles
  const handleTitles: ApiHandler = async (data) => {
    const titleMatcher = await repo.getTemplateMatcher('data/title.csv');
    const transEvents = (events: unknown) => {
      if (!Array.isArray(events)) return;
      for (const ev of events) {
        if (!ev || typeof ev !== 'object') continue;
        const rec = ev as Record<string, unknown>;
        titleMatcher.translateField(rec, 'name');
        if (Array.isArray(rec.communications)) {
          for (const commu of rec.communications) {
            if (commu && typeof commu === 'object') {
              titleMatcher.translateField(commu as Record<string, unknown>, 'name');
              titleMatcher.translateField(commu as Record<string, unknown>, 'title');
            }
          }
        }
      }
    };
    transEvents(data.gameEvents);
    transEvents(data.specialEvents);

    for (const key of ['albumCommunicationTitles', 'communications', 'voices'] as const) {
      const list = data[key];
      if (!Array.isArray(list)) continue;
      for (const item of list) {
        if (item && typeof item === 'object') {
          titleMatcher.translateField(item as Record<string, unknown>, 'title');
          titleMatcher.translateField(item as Record<string, unknown>, 'releasedConditionComment');
        }
      }
    }
  };

  router.register('GET', ['characterAlbums', 'album/top'], handleTitles);
  router.register('POST', ['characterAlbums/characters/{num}', 'produceMarathons/{num}/top'], handleTitles);

  // 5. Support Skills & Fight Skills (support-skill.csv + idol-filter.csv)
  const translateSupportSkillList = (
    list: unknown,
    supportMatcher: TemplateTextMatcher,
    filterMatcher: TemplateTextMatcher,
  ) => {
    if (!Array.isArray(list)) return;
    for (const item of list) {
      if (!item || typeof item !== 'object') continue;
      const rec = item as Record<string, unknown>;
      supportMatcher.translateField(rec, 'description');
      if (Array.isArray(rec.replaceDescriptions)) {
        for (const rd of rec.replaceDescriptions) {
          if (rd && typeof rd === 'object') {
            supportMatcher.translateField(rd as Record<string, unknown>, 'description');
          }
        }
      }
      if (typeof rec.name === 'string') {
        const name = rec.name;
        if (name.includes('マスタリー') && !name.endsWith('マスタリー')) {
          const idx = name.lastIndexOf('マスタリー') + 'マスタリー'.length;
          const prefix = name.slice(0, idx);
          const suffix = name.slice(idx);
          rec.name = filterMatcher.translate(prefix) + suffix;
        } else {
          filterMatcher.translateField(rec, 'name');
        }
      }
    }
  };

  const translateFightSkill = (
    fightSkill: unknown,
    supportMatcher: TemplateTextMatcher,
  ): void => {
    if (!fightSkill || typeof fightSkill !== 'object') return;
    const rec = fightSkill as Record<string, unknown>;
    supportMatcher.translateField(rec, 'name');
    supportMatcher.translateField(rec, 'comment');
    if (Array.isArray(rec.skills)) {
      for (const entry of rec.skills) {
        const inner = (entry as { skill?: Record<string, unknown> } | null)?.skill;
        if (inner && typeof inner === 'object') {
          supportMatcher.translateField(inner, 'name');
          supportMatcher.translateField(inner, 'comment');
        }
      }
    }
  };

  const translateLessonCards = (cards: unknown, filterMatcher: TemplateTextMatcher): void => {
    if (!Array.isArray(cards)) return;
    for (const card of cards) {
      if (!card || typeof card !== 'object') continue;
      const rec = card as Record<string, unknown>;
      filterMatcher.translateField(rec, 'name');
      filterMatcher.translateField(rec, 'description');
    }
  };

  const translateSupportHolder = (
    holder: unknown,
    supportMatcher: TemplateTextMatcher,
    filterMatcher: TemplateTextMatcher,
  ): void => {
    if (!holder || typeof holder !== 'object') return;
    const rec = holder as Record<string, unknown>;
    translateSupportSkillList(rec.acquiredSupportSkills, supportMatcher, filterMatcher);
    translateSupportSkillList(rec.supportSkills, supportMatcher, filterMatcher);
    translateLessonCards(rec.produceLessonCards, filterMatcher);
    const inner = rec.supportIdol as Record<string, unknown> | undefined;
    if (inner && typeof inner === 'object') {
      translateSupportSkillList(inner.supportSkills, supportMatcher, filterMatcher);
      translateFightSkill(inner.fightSkill, supportMatcher);
    }
  };

  const handleSupportSkills: ApiHandler = async (data) => {
    const [supportMatcher, filterMatcher] = await Promise.all([
      repo.getTemplateMatcher('data/etc/support-skill.csv'),
      repo.getTemplateMatcher('data/etc/idol-filter.csv'),
    ]);

    if (Array.isArray(data)) {
      for (const deck of data) {
        if (!deck || typeof deck !== 'object') continue;
        const members = (deck as { userSupportIdols?: unknown }).userSupportIdols;
        if (Array.isArray(members)) {
          for (const s of members) translateSupportHolder(s, supportMatcher, filterMatcher);
        }
      }
      return;
    }

    const target = (data.userSupportIdol ?? data) as Record<string, unknown>;
    translateSupportHolder(target, supportMatcher, filterMatcher);

    if (Array.isArray(data.userSupportIdols)) {
      for (const s of data.userSupportIdols) {
        translateSupportHolder(s, supportMatcher, filterMatcher);
      }
    }
    if (Array.isArray(data.userDecks)) {
      for (const deck of data.userDecks) {
        const members = (deck as { userSupportIdols?: unknown })?.userSupportIdols;
        if (!Array.isArray(members)) continue;
        for (const s of members) {
          translateSupportHolder(s, supportMatcher, filterMatcher);
        }
      }
    }
    if (Array.isArray(data.userProduceSupportIdols)) {
      for (const ps of data.userProduceSupportIdols) {
        translateSupportHolder((ps as { userSupportIdol?: unknown })?.userSupportIdol, supportMatcher, filterMatcher);
      }
    }
    const fesIdol = data.userFesIdol as { userFesSupportIdols?: unknown } | undefined;
    if (Array.isArray(fesIdol?.userFesSupportIdols)) {
      for (const s of fesIdol.userFesSupportIdols) {
        translateSupportHolder(s, supportMatcher, filterMatcher);
      }
    }
    if (Array.isArray(data.userJointFesDecks)) {
      for (const deck of data.userJointFesDecks) {
        const members = (deck as { userFesDeckMembers?: unknown })?.userFesDeckMembers;
        if (!Array.isArray(members)) continue;
        for (const m of members) {
          translateSupportHolder(
            (m as { userFightSupportIdol?: unknown })?.userFightSupportIdol,
            supportMatcher,
            filterMatcher,
          );
        }
      }
    }
  };

  router.register(
    'GET',
    [
      'userSupportIdols/{num}',
      'userSupportIdols/statusMax',
      'v2/userSupportIdols',
      'produceTeachingSupportIdols/{num}',
      'userProduce(Teaching)?SupportIdols/{num}',
      'userReserveSupportIdols/userSupportIdol/{num}',
      'produces/{num}/decks',
      'produces/{num}/actions/ready/userDecks',
      'userFesIdols/{num}',
      'userProduces',
      'userProduces/skillPanels',
      'poker/produceDecks(\\?.*)?',
      'poker/fesDecks',
      'v2/userJointFesDecks',
    ],
    handleSupportSkills,
  );
  router.register(
    'POST',
    [
      'produces/{num}/actions/ready',
      'userSupportIdols/{num}/produceExSkills/{num}/actions/set',
      'produces/actions/(resume|next|act)',
      'produces/auditions/autoFinish',
      'produces/concerts/autoFinish',
      'userProduces/skillPanels/{num}',
    ],
    handleSupportSkills,
  );
  router.register(
    'PATCH',
    ['userSupportIdols/{num}', 'produces/{num}/produceItem/consume', 'poker/produceDecks/{num}'],
    handleSupportSkills,
  );

  // 6. EX Skills (etc/ex-skill.csv)
  const handleExSkills: ApiHandler = async (data) => {
    const exMatcher = await repo.getTemplateMatcher('data/etc/ex-skill.csv');
    const translateExList = (list: unknown) => {
      if (!Array.isArray(list)) return;
      for (const entry of list) {
        if (!entry || typeof entry !== 'object') continue;
        const rec = entry as Record<string, unknown>;
        const target = (rec.produceExSkill ?? rec) as Record<string, unknown>;
        exMatcher.translateField(target, 'name');
        exMatcher.translateField(target, 'description');
        const upg = (rec.produceExSkillUpgrade as { produceExSkill?: Record<string, unknown> } | undefined)
          ?.produceExSkill;
        if (upg) {
          exMatcher.translateField(upg, 'name');
          exMatcher.translateField(upg, 'description');
        }
      }
    };

    translateExList(data.userIdolProduceExSkills);
    translateExList(data.userProduceIdolProduceExSkills);
    translateExList(data.userSupportIdolProduceExSkills);
    translateExList(data.userProduceSupportIdolProduceExSkills);
    translateExList(data.produceExSkillRewards);
    translateExList(data.userProduceExSkills);
    if (Array.isArray(data)) {
      translateExList(data);
      for (const item of data) {
        if (!item || typeof item !== 'object') continue;
        const rec = item as Record<string, unknown>;
        translateExList(rec.userIdolProduceExSkills);
        translateExList(rec.userSupportIdolProduceExSkills);
      }
    }
    if (Array.isArray(data.userSupportIdols)) {
      for (const s of data.userSupportIdols) {
        translateExList((s as Record<string, unknown>)?.userSupportIdolProduceExSkills);
      }
    }
    if (Array.isArray(data.userIdols)) {
      for (const u of data.userIdols) {
        translateExList((u as Record<string, unknown>)?.userIdolProduceExSkills);
      }
    }

    const fesIdol = data.userFesIdol as Record<string, unknown> | undefined;
    if (fesIdol) {
      translateExList(fesIdol.userFesIdolProduceExSkills);
      if (Array.isArray(fesIdol.userFesSupportIdols)) {
        for (const spt of fesIdol.userFesSupportIdols) {
          translateExList((spt as Record<string, unknown>)?.userFesSupportIdolProduceExSkills);
        }
      }
    }
    if (data.produceExSkill && typeof data.produceExSkill === 'object') {
      exMatcher.translateField(data.produceExSkill as Record<string, unknown>, 'name');
      exMatcher.translateField(data.produceExSkill as Record<string, unknown>, 'description');
    }
  };

  router.register(
    'GET',
    [
      'userIdols',
      'v2/userSupportIdols',
      'userIdols/produceExSkillTop',
      'userSupportIdols/produceExSkillTop',
      'userIdols/{num}/produceExSkillTop',
      'userSupportIdols/{num}/produceExSkillTop',
      'userIdols/{num}',
      'userSupportIdols/{num}',
      'userProduce(Teaching)?Idols/{num}',
      'userProduce(Teaching)?SupportIdols/{num}',
      'userFesIdols/{num}',
      'userProducerSkills/summaries',
      'poker/produceDecks(\\?.*)?',
      'poker/fesDecks',
    ],
    handleExSkills,
  );
  router.register(
    'POST',
    [
      'userIdols/{num}/produceExSkills/{num}/actions/set',
      'userSupportIdols/{num}/produceExSkills/{num}/actions/set',
      'produces/actions/result',
      'userProduceExSkills/actions/upgrade',
    ],
    handleExSkills,
  );

  // 7. Idol Filter & Produce Titles
  const handleFilterOptions: ApiHandler = async (data) => {
    const filterMatcher = await repo.getTemplateMatcher('data/etc/idol-filter.csv');
    for (const key of ['businesses', 'units'] as const) {
      if (Array.isArray(data[key])) {
        (data[key] as Record<string, unknown>[]).forEach((item) =>
          filterMatcher.translateField(item, 'name'),
        );
      }
    }
    if (Array.isArray(data.produces)) {
      (data.produces as Record<string, unknown>[]).forEach((item) =>
        filterMatcher.translateField(item, 'title'),
      );
    }
    if (Array.isArray(data.characters)) {
      for (const ch of data.characters as Record<string, unknown>[]) {
        filterMatcher.translateField(ch, 'name');
        filterMatcher.translateField(ch, 'firstName');
        if (ch.unit && typeof ch.unit === 'object') {
          filterMatcher.translateField(ch.unit as Record<string, unknown>, 'name');
        }
      }
    }
    for (const key of [
      'activeSkills',
      'environmentAptitudes',
      'fightSkills',
      'ideas',
      'idolArrivalTypes',
      'knowHowBooks',
      'musicStyleAptitudes',
      'performanceAptitudes',
      'searchableSupportSkillLessonCardDropRateUpEffects',
      'supportSkillAttributes',
      'supportSkillEffects',
    ] as const) {
      if (Array.isArray(data[key])) {
        (data[key] as Record<string, unknown>[]).forEach((item) =>
          filterMatcher.translateField(item, 'label'),
        );
      }
    }
    if (Array.isArray(data.knowHowBookDetails)) {
      for (const detail of data.knowHowBookDetails as Record<string, unknown>[]) {
        filterMatcher.translateField(detail, 'label');
        if (Array.isArray(detail.knowHowBookDetailEffects)) {
          for (const eff of detail.knowHowBookDetailEffects as Record<string, unknown>[]) {
            filterMatcher.translateField(eff, 'label');
          }
        }
      }
    }
    translateLessonCards(data.produceLessonCards, filterMatcher);
  };
  router.register('GET', ['searchPopupContents'], handleFilterOptions);

  const handleProduceTitles: ApiHandler = async (data) => {
    const titleMatcher = await repo.getTemplateMatcher('data/title.csv');
    if (Array.isArray(data.produceEvents)) {
      for (const ev of data.produceEvents) {
        if (ev && typeof ev === 'object') {
          titleMatcher.translateField(ev as Record<string, unknown>, 'title');
        }
      }
    }
    if (Array.isArray(data.produceHintSettings)) {
      for (const h of data.produceHintSettings) {
        if (h && typeof h === 'object') {
          titleMatcher.translateField(h as Record<string, unknown>, 'title');
        }
      }
    }
    const up = (data.userProduce as { produce?: Record<string, unknown> } | undefined)?.produce;
    if (up) titleMatcher.translateField(up, 'title');
    if (Array.isArray(data.userProduceAreas)) {
      for (const area of data.userProduceAreas) {
        const p = (area as { produce?: Record<string, unknown> } | null)?.produce;
        if (p) titleMatcher.translateField(p, 'title');
      }
    }
  };
  router.register('GET', ['userProduceAreas'], handleProduceTitles);
  router.register(
    'POST',
    ['myPage', 'userProduceAreas', 'produces/actions/(resume|next|finish|act)', 'produceTeachings/resume'],
    handleProduceTitles,
  );

  // 8. Character Profiles (profile.csv + idol-name.csv + idol-filter.csv)
  const handleCharacterProfile: ApiHandler = async (data) => {
    const [profileMap, idolNameMap, filterMatcher] = await Promise.all([
      repo.getProfileMap(),
      repo.getIdolNameMap(),
      repo.getTemplateMatcher('data/etc/idol-filter.csv'),
    ]);
    const applyProfile = (charObj: unknown) => {
      if (!charObj || typeof charObj !== 'object') return;
      const chara = charObj as Record<string, unknown>;
      if (typeof chara.name === 'string') {
        const hit = idolNameMap.get(chara.name);
        if (hit) chara.name = hit;
      }
      if (typeof chara.firstName === 'string') {
        const hit = idolNameMap.get(chara.firstName);
        if (hit) chara.firstName = hit;
        else filterMatcher.translateField(chara, 'firstName');
      }
      if (chara.unit && typeof chara.unit === 'object') {
        filterMatcher.translateField(chara.unit as Record<string, unknown>, 'name');
      }
      const row = profileMap.get(String(chara.id ?? ''));
      if (!row) return;
      for (const [k, v] of Object.entries(row)) {
        if (k === 'id' || !v || !chara[k]) continue;
        if (k === 'unit' && typeof chara.unit === 'object' && chara.unit !== null) {
          (chara.unit as Record<string, unknown>).name = v;
        } else if (typeof chara[k] === 'string') {
          chara[k] = v;
        }
      }
    };

    if (Array.isArray(data)) {
      for (const item of data) {
        if (!item || typeof item !== 'object') continue;
        const rec = item as Record<string, unknown>;
        applyProfile((rec.idol as { character?: unknown } | undefined)?.character);
        applyProfile((rec.supportIdol as { character?: unknown } | undefined)?.character);
      }
      return;
    }

    if (data.id && (data.starSign || data.hobby || data.characterVoice)) {
      applyProfile(data);
    }
    applyProfile((data.userCharacter as { character?: unknown } | undefined)?.character);
    applyProfile((data.idol as { character?: unknown } | undefined)?.character);
    applyProfile((data.supportIdol as { character?: unknown } | undefined)?.character);
    applyProfile(
      (data.userFesIdol as { idol?: { character?: unknown } } | undefined)?.idol?.character,
    );
    const fesSupports = (data.userFesIdol as { userFesSupportIdols?: unknown } | undefined)
      ?.userFesSupportIdols;
    if (Array.isArray(fesSupports)) {
      for (const s of fesSupports) {
        applyProfile((s as { supportIdol?: { character?: unknown } })?.supportIdol?.character);
      }
    }
    if (Array.isArray(data.userSupportIdols)) {
      for (const s of data.userSupportIdols) {
        applyProfile((s as { supportIdol?: { character?: unknown } })?.supportIdol?.character);
      }
    }
    if (Array.isArray(data.userProduceSupportIdols)) {
      for (const ps of data.userProduceSupportIdols) {
        applyProfile(
          (ps as { userSupportIdol?: { supportIdol?: { character?: unknown } } })?.userSupportIdol
            ?.supportIdol?.character,
        );
      }
    }
  };
  router.register(
    'GET',
    [
      'userIdols',
      'userIdols/{num}',
      'userSupportIdols/{num}',
      'v2/userSupportIdols',
      'userFesIdols/{num}',
      'userProduces/skillPanels',
      'poker/produceDecks(\\?.*)?',
      'poker/fesDecks',
    ],
    handleCharacterProfile,
  );
  router.register('POST', ['characterAlbums/characters/{num}', 'userProduces/skillPanels/{num}'], handleCharacterProfile);
  router.register('PATCH', ['poker/produceDecks/{num}'], handleCharacterProfile);

  // 9. Character Voice Bubbles & Comments (myPage / fesTop / produce / gasha / album)
  let mergedSpeakerMap: Map<string, string> | null = null;
  const buildSpeakerMap = (
    nameMap: ReadonlyMap<string, string>,
    idolNameMap: ReadonlyMap<string, string>,
  ): Map<string, string> => {
    const out = new Map<string, string>(nameMap);
    for (const [k, v] of idolNameMap) {
      if (!out.has(k)) out.set(k, v);
      const compactK = k.replace(/\s+/g, '');
      const compactV = v.replace(/\s+/g, '');
      if (compactK && !out.has(compactK)) out.set(compactK, compactV);
      const partsK = k.split(/\s+/);
      const partsV = v.split(/\s+/);
      if (partsK.length === 2 && partsV.length === 2) {
        if (partsK[1] && !out.has(partsK[1])) out.set(partsK[1], partsV[1]);
      }
    }
    // CoMETIK & newer idols not yet in upstream etc/idol-name.csv
    const extras: ReadonlyArray<[string, string]> = [
      ['鈴木 羽那', '铃木 羽那'],
      ['鈴木羽那', '铃木羽那'],
      ['羽那', '羽那'],
      ['郁田 はるき', '郁田 阳希'],
      ['郁田はるき', '郁田阳希'],
      ['はるき', '阳希'],
    ];
    for (const [k, v] of extras) {
      if (!out.has(k)) out.set(k, v);
    }
    return out;
  };

  const translateVoiceField = async (
    list: unknown[],
    field = 'comment',
    translateSpeakerName = false,
  ): Promise<void> => {
    if (list.length === 0) return;
    const [typeTextMap, commStoryMap, compactVoiceMap, nameMap, idolNameMap] = await Promise.all([
      repo.getTypeTextMap(),
      repo.getCommStoryMap(),
      repo.getCompactVoiceMap(),
      repo.getNameMap(),
      repo.getIdolNameMap(),
    ]);

    if (!mergedSpeakerMap && (nameMap.size > 0 || idolNameMap.size > 0)) {
      mergedSpeakerMap = buildSpeakerMap(nameMap, idolNameMap);
    }

    const spMap = mergedSpeakerMap ?? nameMap;
    const missedVoices: Array<{ rec: Record<string, unknown>; norm: string }> = [];
    for (const entry of list) {
      if (!entry || typeof entry !== 'object') continue;
      const rec = entry as Record<string, unknown>;
      if (typeof rec[field] === 'string' && (rec[field] as string).trim()) {
        const raw = rec[field] as string;
        const norm = normalizeLookupText(raw);
        const compact = norm.replace(/[\s\u3000]+/g, '');
        const hit =
          typeTextMap.get(norm) ??
          commStoryMap.get(norm) ??
          compactVoiceMap.get(compact);
        if (hit) {
          rec[field] = hit;
        } else {
          editor?.recordUntranslatedVoice(raw);
          missedVoices.push({ rec, norm });
        }
      }
      if (translateSpeakerName) {
        for (const nameKey of ['speakerName', 'firstName', 'name'] as const) {
          if (typeof rec[nameKey] === 'string' && (rec[nameKey] as string).trim()) {
            const origName = rec[nameKey] as string;
            const nextName = translateSpeaker(origName, spMap);
            if (nextName !== origName) {
              rec[nameKey] = nextName;
            }
          }
        }
      }
    }

    if (missedVoices.length > 0 && translator?.isVoiceTranslationEnabled()) {
      try {
        const mtMap = await translator.translateVoices(
          missedVoices.map((m) => m.norm),
          { budgetMs: 2500 },
        );
        for (const { rec, norm } of missedVoices) {
          const trans = mtMap.get(norm);
          if (trans) {
            rec[field] = trans;
          }
        }
      } catch {
        // Silent degrade on live API voice MT failure
      }
    }
  };

  const collectVoiceObjects = (root: unknown, out: unknown[], seen = new Set<unknown>(), depth = 0): void => {
    if (!root || typeof root !== 'object' || depth > 8 || seen.has(root)) return;
    seen.add(root);
    if (Array.isArray(root)) {
      for (const item of root) collectVoiceObjects(item, out, seen, depth + 1);
      return;
    }
    const rec = root as Record<string, unknown>;
    if (
      (typeof rec.comment === 'string' && rec.comment.trim()) ||
      (typeof rec.firstName === 'string' && rec.firstName.trim()) ||
      (typeof rec.speakerName === 'string' && rec.speakerName.trim())
    ) {
      out.push(rec);
    }
    for (const val of Object.values(rec)) {
      if (val && typeof val === 'object') {
        collectVoiceObjects(val, out, seen, depth + 1);
      }
    }
  };

  const handleMyPageVoices: ApiHandler = async (data) => {
    const list: unknown[] = [];
    if (data.userHomeDeck) {
      collectVoiceObjects(data.userHomeDeck, list);
    }
    if (data.userHomeAnimationDeck) {
      collectVoiceObjects(data.userHomeAnimationDeck, list);
    }
    if (data.userHomeUnitDeck) {
      collectVoiceObjects(data.userHomeUnitDeck, list);
    }
    await translateVoiceField(list, 'comment', true);
  };

  const handleFesTopVoices: ApiHandler = async (data) => {
    const members = (data.userFesDeck as { userFesDeckMembers?: Array<{ fesTopCharacterReactions?: unknown[] }> } | undefined)
      ?.userFesDeckMembers;
    if (!Array.isArray(members)) return;
    const list: unknown[] = [];
    for (const m of members) {
      if (Array.isArray(m?.fesTopCharacterReactions)) list.push(...m.fesTopCharacterReactions);
    }
    await translateVoiceField(list, 'comment', false);
  };

  const handleProduceVoices: ApiHandler = async (data) => {
    const list: unknown[] = [];
    const topReact = data.topCharacterReaction as Record<string, unknown> | undefined;
    if (topReact) {
      for (const k of [
        'moveReactions',
        'skillReleasedReactions',
        'touchExReactions',
        'touchReactions',
        'waitReactions',
      ]) {
        if (Array.isArray(topReact[k])) list.push(...(topReact[k] as unknown[]));
      }
    }
    for (const k of [
      'produceStaffComments',
      'produceStaffConcertComments',
      'produceStaffEndingComments',
      'produceStaffFailComments',
      'produceStaffSeasonComments',
      'producePresidentComments',
      'characterTrustLevelUpComments',
    ]) {
      if (Array.isArray(data[k])) list.push(...(data[k] as unknown[]));
    }
    if (data.characterComment) {
      list.push(...(Array.isArray(data.characterComment) ? data.characterComment : [data.characterComment]));
    }
    const lr = data.lessonResult as Record<string, unknown> | undefined;
    if (lr) {
      for (const k of [
        'produceActCutinComment',
        'produceRestBoostIdolComment',
        'produceRestBoostSupportIdolComment',
        'produceRestComments',
      ]) {
        if (lr[k]) list.push(...(Array.isArray(lr[k]) ? (lr[k] as unknown[]) : [lr[k]]));
      }
    }
    await translateVoiceField(list, 'comment', true);
  };

  const handleAlbumAndGashaVoices: ApiHandler = async (data) => {
    const list: unknown[] = [];
    if (Array.isArray(data.produceIdols)) {
      for (const p of data.produceIdols as Array<{ comment?: unknown }>) {
        if (p?.comment) list.push(p.comment);
      }
    }
    if (Array.isArray(data.voices)) {
      for (const v of data.voices as Array<{ characterTrustLevelComment?: unknown }>) {
        if (v?.characterTrustLevelComment) list.push(v.characterTrustLevelComment);
      }
    }
    if (Array.isArray(data.gashaDraws)) {
      for (const g of data.gashaDraws as Array<{ comment?: unknown }>) {
        if (g?.comment) list.push(g.comment);
      }
    }
    await translateVoiceField(list, 'comment', false);
  };

  router.register('GET', ['userProduces'], handleProduceVoices);
  router.register('POST', ['myPage'], handleMyPageVoices);
  router.register('POST', ['fesTop'], handleFesTopVoices);
  router.register(
    'POST',
    [
      'produces/actions/(resume|next|endWeek|act|result|finish)',
      'produces/({num}/audition|concert)/actions/(start|finish)',
    ],
    handleProduceVoices,
  );
  router.register(
    'POST',
    ['characterAlbums/characters/{num}', 'gashas/{num}/actions/draw'],
    handleAlbumAndGashaVoices,
  );

  // 10. 283 Stage (poker/* + pokerIdol + pokerSupportIdol)
  const translatePokerMeta = (obj: unknown, pokerMatcher: TemplateTextMatcher): void => {
    if (!obj || typeof obj !== 'object') return;
    const rec = obj as Record<string, unknown>;
    pokerMatcher.translateField(rec, 'name');
    if (!pokerMatcher.translateField(rec, 'description')) {
      pokerMatcher.translateLinesField(rec, 'description');
    }
  };

  const translatePokerJokerCard = (card: unknown, pokerMatcher: TemplateTextMatcher): void => {
    if (!card || typeof card !== 'object') return;
    const rec = card as Record<string, unknown>;
    translatePokerMeta(rec, pokerMatcher);
    pokerMatcher.translateField(rec, 'customAppearanceDescription');
  };

  const translatePokerIdol = (pokerIdol: unknown, pokerMatcher: TemplateTextMatcher): void => {
    if (!pokerIdol || typeof pokerIdol !== 'object') return;
    const rec = pokerIdol as Record<string, unknown>;
    translatePokerMeta(rec, pokerMatcher);
    for (const key of [
      'pokerIdolSkills',
      'pokerIdolPassiveSkills',
      'pokerParameterLimitBonuses',
    ] as const) {
      if (Array.isArray(rec[key])) {
        for (const s of rec[key] as unknown[]) {
          translatePokerMeta(s, pokerMatcher);
        }
      }
    }
  };

  const translatePokerSupportIdol = (
    pokerSpt: unknown,
    pokerMatcher: TemplateTextMatcher,
  ): void => {
    if (!pokerSpt || typeof pokerSpt !== 'object') return;
    const rec = pokerSpt as Record<string, unknown>;
    translatePokerMeta(rec, pokerMatcher);
    for (const key of [
      'pokerSupportIdolSkills',
      'pokerSupportIdolPassiveSkills',
      'pokerParameterLimitBonuses',
    ] as const) {
      if (Array.isArray(rec[key])) {
        for (const s of rec[key] as unknown[]) {
          translatePokerMeta(s, pokerMatcher);
        }
      }
    }
    if (Array.isArray(rec.pokerJokerCards)) {
      for (const jc of rec.pokerJokerCards) {
        translatePokerJokerCard(jc, pokerMatcher);
      }
    }
  };

  const translatePokerDeck = (deck: unknown, pokerMatcher: TemplateTextMatcher): void => {
    if (!deck || typeof deck !== 'object') return;
    const rec = deck as Record<string, unknown>;
    pokerMatcher.translateField(rec, 'name');
    pokerMatcher.translateField(rec, 'mostAchievedHandName');
    translatePokerMeta(
      (rec.userPokerCardFront as { pokerCardFront?: unknown } | undefined)?.pokerCardFront,
      pokerMatcher,
    );
    translatePokerMeta(
      (rec.userPokerCardDesign as { pokerCardDesign?: unknown } | undefined)?.pokerCardDesign,
      pokerMatcher,
    );
    translatePokerMeta(
      (rec.userPokerBlindBackground as { pokerBlindBackground?: unknown } | undefined)
        ?.pokerBlindBackground,
      pokerMatcher,
    );
    translatePokerMeta(
      (rec.userPokerBossBlindBackground as { pokerBlindBackground?: unknown } | undefined)
        ?.pokerBlindBackground,
      pokerMatcher,
    );
    if (Array.isArray(rec.pokerProduceAchievements)) {
      for (const ach of rec.pokerProduceAchievements) {
        translatePokerMeta(ach, pokerMatcher);
      }
    }
  };

  const handlePoker: ApiHandler = async (data) => {
    const pokerMatcher = await repo.getTemplateMatcher('data/etc/poker.csv');

    if (Array.isArray(data)) {
      for (const item of data) {
        if (!item || typeof item !== 'object') continue;
        const rec = item as Record<string, unknown>;
        if ('pokerIdol' in rec) {
          translatePokerIdol(rec.pokerIdol, pokerMatcher);
        }
        if ('pokerSupportIdol' in rec) {
          translatePokerSupportIdol(rec.pokerSupportIdol, pokerMatcher);
        }
        // GET poker/achievements returns a root array of { name, description }
        if ('conditionType' in rec || 'isAchieved' in rec) {
          translatePokerMeta(rec, pokerMatcher);
        }
      }
      return;
    }

    // Poker hands & filter lists
    for (const key of [
      'pokerHands',
      'pokerProduceDeckIdolFilterHands',
      'pokerProduceDeckIdolFilterSkills',
      'pokerProduceDeckSupportIdolFilterChargeTargets',
      'pokerProduceDeckSupportIdolFilterSkills',
      'pokerFesDeckFilterSkillEffects',
      'pokerFesDeckFilterSkillTargets',
      'userPokerFesDeckGroups',
    ] as const) {
      if (Array.isArray(data[key])) {
        for (const item of data[key] as Record<string, unknown>[]) {
          pokerMatcher.translateField(item, 'name');
        }
      }
    }

    if (Array.isArray(data.pokerJokerCards)) {
      for (const jc of data.pokerJokerCards) {
        translatePokerJokerCard(jc, pokerMatcher);
      }
    }

    if (Array.isArray(data.pokerCardEnhancements)) {
      for (const enh of data.pokerCardEnhancements) {
        if (!enh || typeof enh !== 'object') continue;
        const rec = enh as Record<string, unknown>;
        translatePokerMeta(rec, pokerMatcher);
        if (Array.isArray(rec.pokerCardEnhancementSkills)) {
          for (const s of rec.pokerCardEnhancementSkills) {
            translatePokerMeta(s, pokerMatcher);
          }
        }
      }
    }

    if (Array.isArray(data.userPokerCardFronts)) {
      for (const item of data.userPokerCardFronts) {
        translatePokerMeta(
          (item as { pokerCardFront?: unknown })?.pokerCardFront,
          pokerMatcher,
        );
      }
    }
    if (Array.isArray(data.userPokerCardDesigns)) {
      for (const item of data.userPokerCardDesigns) {
        translatePokerMeta(
          (item as { pokerCardDesign?: unknown })?.pokerCardDesign,
          pokerMatcher,
        );
      }
    }
    if (Array.isArray(data.userPokerBlindBackgrounds)) {
      for (const item of data.userPokerBlindBackgrounds) {
        translatePokerMeta(
          (item as { pokerBlindBackground?: unknown })?.pokerBlindBackground,
          pokerMatcher,
        );
      }
    }
    if (Array.isArray(data.pokerProduceCommunications)) {
      for (const comm of data.pokerProduceCommunications) {
        if (comm && typeof comm === 'object') {
          pokerMatcher.translateField(comm as Record<string, unknown>, 'title');
        }
      }
    }
    if (Array.isArray(data.pokerProduces)) {
      for (const prod of data.pokerProduces) {
        if (!prod || typeof prod !== 'object') continue;
        const rec = prod as Record<string, unknown>;
        if (!pokerMatcher.translateField(rec, 'description')) {
          pokerMatcher.translateLinesField(rec, 'description');
        }
        if (rec.gameEvent && typeof rec.gameEvent === 'object') {
          pokerMatcher.translateField(rec.gameEvent as Record<string, unknown>, 'name');
        }
      }
    }
    if (Array.isArray(data.userRecoveryItems)) {
      const itemMatcher = await repo.getTemplateMatcher('data/etc/item.csv');
      for (const row of data.userRecoveryItems) {
        const ri = (row as { recoveryItem?: Record<string, unknown> } | null)?.recoveryItem;
        if (ri && typeof ri === 'object') {
          itemMatcher.translateField(ri, 'name');
          itemMatcher.translateLinesField(ri, 'comment');
        }
      }
    }

    if (Array.isArray(data.produceDecks)) {
      for (const deck of data.produceDecks) translatePokerDeck(deck, pokerMatcher);
    }
    if (data.userPokerProduceDeck) {
      translatePokerDeck(data.userPokerProduceDeck, pokerMatcher);
    }
    if (Array.isArray(data.userPokerFesDecks)) {
      for (const deck of data.userPokerFesDecks) translatePokerDeck(deck, pokerMatcher);
    }

    translatePokerIdol(data.pokerIdol, pokerMatcher);
    translatePokerSupportIdol(data.pokerSupportIdol, pokerMatcher);
    translatePokerIdol((data.userIdol as { pokerIdol?: unknown } | undefined)?.pokerIdol, pokerMatcher);
    translatePokerIdol((data.idol as { pokerIdol?: unknown } | undefined)?.pokerIdol, pokerMatcher);
    translatePokerIdol((data.userFesIdol as { pokerIdol?: unknown } | undefined)?.pokerIdol, pokerMatcher);
    translatePokerSupportIdol(
      (data.userSupportIdol as { pokerSupportIdol?: unknown } | undefined)?.pokerSupportIdol,
      pokerMatcher,
    );
    translatePokerSupportIdol(
      (data.supportIdol as { pokerSupportIdol?: unknown } | undefined)?.pokerSupportIdol,
      pokerMatcher,
    );
    if (Array.isArray(data.userIdols)) {
      for (const u of data.userIdols) {
        translatePokerIdol((u as { pokerIdol?: unknown })?.pokerIdol, pokerMatcher);
      }
    }
    if (Array.isArray(data.userSupportIdols)) {
      for (const s of data.userSupportIdols) {
        translatePokerSupportIdol((s as { pokerSupportIdol?: unknown })?.pokerSupportIdol, pokerMatcher);
      }
    }
    if (Array.isArray(data.userFesIdols)) {
      for (const f of data.userFesIdols) {
        translatePokerIdol((f as { pokerIdol?: unknown })?.pokerIdol, pokerMatcher);
      }
    }
  };

  router.register(
    'GET',
    [
      'poker/pokerHands',
      'poker/jokerCards',
      'poker/achievements',
      'poker/produceDeckFilters',
      'poker/fesDeckFilters',
      'poker/fesDecks',
      'poker/produceDecks(\\?.*)?',
      'poker/top',
      'poker/cardFronts',
      'poker/cardDesigns',
      'poker/blindBackgrounds',
      'poker/produces/prologueCommunications',
      'userIdols(\\?.*)?',
      'v2/userIdols(\\?.*)?',
      'userIdols/{num}(\\?.*)?',
      'userIdols/statusMax(\\?.*)?',
      'userSupportIdols(\\?.*)?',
      'v2/userSupportIdols(\\?.*)?',
      'userSupportIdols/{num}(\\?.*)?',
      'userSupportIdols/statusMax(\\?.*)?',
      'userFesIdols(\\?.*)?',
      'userFesIdols/{num}(\\?.*)?',
    ],
    handlePoker,
  );
  router.register('PATCH', ['poker/produceDecks/{num}'], handlePoker);

  // 11. Match Live (jointFes/*, v2/userJointFesDecks, facilities, aptitudes)
  const translateAptitudeList = (list: unknown, matcher: TemplateTextMatcher): void => {
    if (!Array.isArray(list)) return;
    for (const item of list) {
      if (item && typeof item === 'object') {
        matcher.translateField(item as Record<string, unknown>, 'name');
      }
    }
  };

  const handleJointFes: ApiHandler = async (data) => {
    const jointFesMatcher = await repo.getTemplateMatcher('data/etc/joint-fes.csv');

    if (Array.isArray(data.achieveBonuses)) {
      for (const b of data.achieveBonuses) {
        if (b && typeof b === 'object') {
          jointFesMatcher.translateField(b as Record<string, unknown>, 'title');
        }
      }
    }
    if (Array.isArray(data.areas)) {
      for (const a of data.areas) {
        if (a && typeof a === 'object') {
          jointFesMatcher.translateField(a as Record<string, unknown>, 'name');
        }
      }
    }
    if (data.gameEvent && typeof data.gameEvent === 'object') {
      jointFesMatcher.translateField(data.gameEvent as Record<string, unknown>, 'name');
    }
    if (data.group && typeof data.group === 'object') {
      jointFesMatcher.translateField(data.group as Record<string, unknown>, 'name');
    }
    if (Array.isArray(data.serifs)) {
      await translateVoiceField(data.serifs, 'serif', false);
    }

    if (data.area && typeof data.area === 'object') {
      const area = data.area as Record<string, unknown>;
      jointFesMatcher.translateField(area, 'name');
      if (area.environmentAptitude && typeof area.environmentAptitude === 'object') {
        jointFesMatcher.translateField(area.environmentAptitude as Record<string, unknown>, 'name');
      }
    }
    if (Array.isArray(data.stages)) {
      for (const st of data.stages) {
        if (!st || typeof st !== 'object') continue;
        const rec = st as Record<string, unknown>;
        jointFesMatcher.translateField(rec, 'name');
        jointFesMatcher.translateField(rec, 'desc');
        if (Array.isArray(rec.achievements)) {
          for (const ach of rec.achievements) {
            if (ach && typeof ach === 'object') {
              jointFesMatcher.translateField(ach as Record<string, unknown>, 'name');
              jointFesMatcher.translateField(ach as Record<string, unknown>, 'comment');
            }
          }
        }
        if (rec.concertBgm && typeof rec.concertBgm === 'object') {
          const bgm = rec.concertBgm as Record<string, unknown>;
          jointFesMatcher.translateField(bgm, 'artist');
          if (bgm.musicStyleAptitude && typeof bgm.musicStyleAptitude === 'object') {
            jointFesMatcher.translateField(bgm.musicStyleAptitude as Record<string, unknown>, 'name');
          }
          if (bgm.performanceAptitude && typeof bgm.performanceAptitude === 'object') {
            jointFesMatcher.translateField(bgm.performanceAptitude as Record<string, unknown>, 'name');
          }
        }
        if (Array.isArray(rec.rewards)) {
          for (const rew of rec.rewards) {
            const content = (rew as { content?: Record<string, unknown> } | null)?.content;
            if (content && typeof content === 'object') {
              jointFesMatcher.translateField(content, 'name');
              jointFesMatcher.translateField(content, 'comment');
            }
          }
        }
      }
    }

    if (Array.isArray(data.trophies)) {
      for (const tr of data.trophies) {
        if (tr && typeof tr === 'object') {
          jointFesMatcher.translateField(tr as Record<string, unknown>, 'name');
          jointFesMatcher.translateField(tr as Record<string, unknown>, 'comment');
        }
      }
    }

    if (Array.isArray(data.fesDeckMemberUnitBonuses)) {
      for (const b of data.fesDeckMemberUnitBonuses) {
        const unit = (b as { unit?: Record<string, unknown> } | null)?.unit;
        if (unit && typeof unit === 'object') {
          jointFesMatcher.translateField(unit, 'name');
        }
      }
    }

    if (Array.isArray(data.userFacilities)) {
      for (const uf of data.userFacilities) {
        const fac = (uf as { facility?: Record<string, unknown> } | null)?.facility;
        if (!fac || typeof fac !== 'object') continue;
        jointFesMatcher.translateField(fac, 'name');
        if (Array.isArray(fac.facilityEffects)) {
          for (const eff of fac.facilityEffects) {
            if (eff && typeof eff === 'object') {
              jointFesMatcher.translateField(eff as Record<string, unknown>, 'comment');
            }
          }
        }
      }
    }
    if (Array.isArray(data.userFacilityItems)) {
      for (const ufi of data.userFacilityItems) {
        const fi = (ufi as { facilityItem?: Record<string, unknown> } | null)?.facilityItem;
        if (fi && typeof fi === 'object') {
          jointFesMatcher.translateField(fi, 'name');
          jointFesMatcher.translateField(fi, 'comment');
        }
      }
    }

    const fesIdol = data.userFesIdol as Record<string, unknown> | undefined;
    if (fesIdol) {
      translateAptitudeList(fesIdol.environmentAptitudes, jointFesMatcher);
      translateAptitudeList(fesIdol.musicStyleAptitudes, jointFesMatcher);
      translateAptitudeList(fesIdol.performanceAptitudes, jointFesMatcher);
    }
  };

  router.register(
    'GET',
    [
      'jointFes',
      'jointFes/areas/{num}/stages',
      'jointFes/trophies',
      'v2/userJointFesDecks',
      'facilities',
      'userFesIdols/{num}',
    ],
    handleJointFes,
  );
}

export function installApiHook(
  ctx: HookContext,
  options: {
    targetArrayProto?: { push: typeof Array.prototype.push };
    detachGlobalOnFirstQueue?: boolean;
    dispatchTimeoutMs?: number;
  } = {},
): HookInstallResult {
  const router = new ApiRouter();
  registerDefaultApiRoutes(router, ctx.repo, ctx.editor, ctx.translator);
  const dispatchTimeoutMs = options.dispatchTimeoutMs ?? 3_500;
  const attachedDetail = 'queue instance attached (Array.prototype.push restored)';
  const result = installApiQueueInterceptor(getPageWindow(), {
    ...options,
    translator: async (method, path, body) => {
      const dispatchPromise = router.dispatch(method, path, body).catch((err) => {
        ctx.diag.recordError('api', err);
      });
      if (dispatchTimeoutMs <= 0) {
        await dispatchPromise;
        return;
      }
      let timer: ReturnType<typeof setTimeout> | null = null;
      await Promise.race([
        dispatchPromise.finally(() => {
          if (timer !== null) {
            clearTimeout(timer);
            timer = null;
          }
        }),
        new Promise<void>((resolve) => {
          timer = setTimeout(() => {
            timer = null;
            ctx.diag.recordError(
              'api',
              new Error(`API translation timed out (${dispatchTimeoutMs}ms, fail-open): ${method} ${path}`),
            );
            resolve();
          }, dispatchTimeoutMs);
        }),
      ]);
    },
    onAttached: () => ctx.diag.setHook('api', 'ok', attachedDetail),
  });
  const detail = result.alreadyInstalled
    ? 'already installed'
    : result.attached
      ? attachedDetail
      : 'queue guard armed (auto-detach on first API request)';
  ctx.diag.setHook('api', 'ok', detail);
  return { name: 'api', status: 'ok', detail };
}
