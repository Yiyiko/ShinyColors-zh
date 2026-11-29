import { normalizeLookupText } from './normalize';

export const STORY_TAG_MARKER = '\u200c';

const POKER_HAND_MAP: Readonly<Record<string, string>> = {
  ハイカード: '高牌',
  ワンペア: '一对',
  ツーペア: '两对',
  スリーカード: '三条',
  ストレート: '顺子',
  フラッシュ: '同花',
  フルハウス: '葫芦',
  シックスストレート: '六连顺',
  フォーカード: '四条',
  ストレートフラッシュ: '同花顺',
  ファイブカード: '五条',
  フラッシュハウス: '同花葫芦',
  フラッシュファイブ: '同花五条',
};

const POKER_STAT_MAP: Readonly<Record<string, string>> = {
  センス: '感性',
  テクニック: '技巧',
};

const POKER_SKILL_TITLE_MAP: Readonly<Record<string, string>> = {
  経験獲得: '经验获得',
  メンタル回復: 'Mental恢复',
  変更回数増加: '更换次数增加',
  手札追加: '手牌追加',
  フォトカード回収: '照片卡回收',
};

const RE_POKER_STAT_TITLE = /^([+＋×])(センス|テクニック)\s*([IVXⅠⅡⅢⅣⅤⅥ]+|\d+)?$/;
const RE_POKER_NAMED_TITLE =
  /^(経験獲得|メンタル回復|変更回数増加|手札追加|フォトカード回収)\s*([IVXⅠⅡⅢⅣⅤⅥ]+|\d+)?$/;
const RE_POKER_APPEARANCE_UP =
  /^自主練時、「(.+?)」の出現率が(極小|小|中|大|特大)アップ$/;
const RE_POKER_CHARGE = /^チャージ[:：](?:(.+?)を)?(\d+)回(確定|変更)する$/;
const RE_POKER_TRIGGER_STAT = /^(確定時|発動時)、(センス|テクニック)([+＋×])(\d+(?:\.\d+)?)$/;
const RE_POKER_TRIGGER_EXP = /^(確定時|発動時)、経験(\d+)獲得$/;
const RE_POKER_TRIGGER_MENTAL = /^(確定時|発動時)、メンタル(\d+)回復$/;
const RE_POKER_HAND_BONUS =
  /^(?:\[条件:(.+?)を累計(\d+)回確定\])?(.+?)([ 　]+)(センス|テクニック)([+＋×])(\d+(?:\.\d+)?)$/;

export interface TextMatcherOptions {
  commonMap?: ReadonlyMap<string, string>;
  typeTextMap?: ReadonlyMap<string, string>;
  typingTtlMs?: number;
  now?: () => number;
}

/**
 * Matches PIXI static and typewriter texts while preventing partial typewriter frames
 * from being corrupted by static dictionary replacements.
 */
export class PixiTextMatcher {
  private commonMap: ReadonlyMap<string, string>;
  private typeTextMap: ReadonlyMap<string, string>;
  private commonNoWrapMap = new Map<string, string>();
  private typeTextNoWrapMap = new Map<string, string>();
  private readonly typingTtlMs: number;
  private readonly now: () => number;
  private activeTyping: Array<{ text: string; expiresAt: number }> = [];

  constructor(options: TextMatcherOptions = {}) {
    this.commonMap = options.commonMap ?? new Map();
    this.typeTextMap = options.typeTextMap ?? new Map();
    this.typingTtlMs = options.typingTtlMs ?? 10_000;
    this.now = options.now ?? (() => Date.now());
    this.rebuildNoWrapIndexes();
  }

  setDictionaries(
    commonMap: ReadonlyMap<string, string>,
    typeTextMap: ReadonlyMap<string, string>,
  ): void {
    this.commonMap = commonMap;
    this.typeTextMap = typeTextMap;
    this.rebuildNoWrapIndexes();
  }

  private rebuildNoWrapIndexes(): void {
    this.commonNoWrapMap.clear();
    for (const [k, v] of this.commonMap) {
      const compact = k.replace(/[\s\u3000]+/g, '');
      if (compact && !this.commonNoWrapMap.has(compact)) {
        this.commonNoWrapMap.set(compact, v);
      }
    }
    this.typeTextNoWrapMap.clear();
    for (const [k, v] of this.typeTextMap) {
      const compact = k.replace(/[\s\u3000]+/g, '');
      if (compact && !this.typeTextNoWrapMap.has(compact)) {
        this.typeTextNoWrapMap.set(compact, v);
      }
    }
  }

  private pruneExpired(): void {
    const current = this.now();
    this.activeTyping = this.activeTyping.filter((item) => item.expiresAt > current);
  }

  private recordTyping(text: string): void {
    this.pruneExpired();
    this.activeTyping.push({ text, expiresAt: this.now() + this.typingTtlMs });
  }

  isTypingPrefix(text: string): boolean {
    this.pruneExpired();
    for (const item of this.activeTyping) {
      if (item.text.startsWith(text)) {
        return true;
      }
    }
    return false;
  }

  translateTypeText(text: string): string {
    if (typeof text !== 'string' || !text.trim()) return text;
    const key = normalizeLookupText(text);
    const hit =
      this.typeTextMap.get(key) ?? this.typeTextNoWrapMap.get(key.replace(/[\s\u3000]+/g, ''));
    const result = hit ?? text;
    this.recordTyping(result);
    return result;
  }

  private lookupExact(key: string): string | undefined {
    const compact = key.replace(/[\s\u3000]+/g, '');
    return (
      this.commonMap.get(key) ??
      this.commonNoWrapMap.get(compact) ??
      this.typeTextMap.get(key) ??
      this.typeTextNoWrapMap.get(compact)
    );
  }

  private translateStageSkillLine(line: string): string | undefined {
    const statTitle = RE_POKER_STAT_TITLE.exec(line);
    if (statTitle) {
      const [, op, stat, rank = ''] = statTitle;
      return `${op}${POKER_STAT_MAP[stat]}${rank}`;
    }

    const namedTitle = RE_POKER_NAMED_TITLE.exec(line);
    if (namedTitle) {
      const [, base, rank = ''] = namedTitle;
      return `${POKER_SKILL_TITLE_MAP[base]}${rank}`;
    }

    const appear = RE_POKER_APPEARANCE_UP.exec(line);
    if (appear) {
      const [, innerName, tier] = appear;
      const transInner = this.lookupExact(innerName) ?? innerName;
      const transTier = tier === '極小' ? '极小' : tier;
      return `自主练习时，“${transInner}”的出现率${transTier}UP`;
    }

    const charge = RE_POKER_CHARGE.exec(line);
    if (charge) {
      const [, hand, count, action] = charge;
      const verb = action === '確定' ? '确定' : '更换';
      if (hand) {
        const transHand = POKER_HAND_MAP[hand];
        if (!transHand) return undefined;
        return `充能：${verb}${count}次${transHand}`;
      }
      return `充能：${verb}${count}次`;
    }

    const trigStat = RE_POKER_TRIGGER_STAT.exec(line);
    if (trigStat) {
      const [, when, stat, op, num] = trigStat;
      const whenZh = when === '確定時' ? '确定时' : '发动时';
      return `${whenZh}，${POKER_STAT_MAP[stat]}${op}${num}`;
    }

    const trigExp = RE_POKER_TRIGGER_EXP.exec(line);
    if (trigExp) {
      const [, when, num] = trigExp;
      const whenZh = when === '確定時' ? '确定时' : '发动时';
      return `${whenZh}，获得${num}经验`;
    }

    const trigMental = RE_POKER_TRIGGER_MENTAL.exec(line);
    if (trigMental) {
      const [, when, num] = trigMental;
      const whenZh = when === '確定時' ? '确定时' : '发动时';
      return `${whenZh}，恢复${num}点Mental`;
    }

    const handBonus = RE_POKER_HAND_BONUS.exec(line);
    if (handBonus) {
      const [, condHand, condCount, hand, sep, stat, op, num] = handBonus;
      const transHand = POKER_HAND_MAP[hand];
      if (!transHand) return undefined;
      if (condHand) {
        const transCondHand = POKER_HAND_MAP[condHand];
        if (!transCondHand) return undefined;
        return `[条件:累计确定${condCount}次${transCondHand}]${transHand}${sep}${POKER_STAT_MAP[stat]}${op}${num}`;
      }
      return `${transHand}${sep}${POKER_STAT_MAP[stat]}${op}${num}`;
    }

    return undefined;
  }

  private translateStageSkillTemplate(key: string): string | undefined {
    if (!key.includes('\n')) {
      return this.translateStageSkillLine(key);
    }
    const lines = key.split('\n');
    let changed = false;
    const translated = lines.map((line) => {
      const hit = this.lookupExact(line) ?? this.translateStageSkillLine(line);
      if (hit && hit !== line) {
        changed = true;
        return hit;
      }
      return line;
    });
    return changed ? translated.join('\n') : undefined;
  }

  translateStaticText(text: string): string {
    if (typeof text !== 'string' || !text.trim()) return text;
    if (text.startsWith(STORY_TAG_MARKER)) return text;
    if (this.isTypingPrefix(text)) return text;
    const key = normalizeLookupText(text);
    return this.lookupExact(key) ?? this.translateStageSkillTemplate(key) ?? text;
  }
}
