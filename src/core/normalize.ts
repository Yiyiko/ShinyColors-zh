export const STORY_PATH_PREFIXES = [
  'produce_events/',
  'produce_communications/',
  'produce_communications_promises/',
  'produce_communication_promise_results/',
  'game_event_communications/',
  'special_communications/',
  'character_special_communications/',
  'mypage_communications/',
  'produce_communication_cheers/',
  'produce_communication_auditions/',
  'produce_communication_judges/',
  'produce_communication_televisions/',
  'business_unit_communication/',
  'poker_produce_events/',
  'support_skills/',
] as const;

export function trimSpaces(str: string | null | undefined): string {
  if (!str) return '';
  return str.replace(/^[ ]+|[ ]+$/g, '');
}

/**
 * Decode literal `\n` / `\r\n` sequences stored in community CSV files into real newlines.
 */
export function decodeCsvNewlines(str: string | null | undefined, preserveDouble = false): string {
  const decoded = trimSpaces(str)
    .replace(/(\\r)?\\n/g, '\n')
    .replace(/\\r/g, '\n');
  return preserveDouble ? decoded : decoded.replace(/\n{2,}/g, '\n');
}

/**
 * Encode real newlines into literal `\n` for community CSV export.
 */
export function encodeCsvNewlines(str: string | null | undefined): string {
  if (!str) return '';
  return str.replace(/\r?\n/g, '\\n').replace(/\r/g, '\\n');
}

/**
 * Normalize runtime text newlines for dictionary lookup.
 */
export function normalizeLookupText(str: string | null | undefined): string {
  return trimSpaces(str).normalize('NFC').replace(/\r\n?/g, '\n').replace(/\n{2,}/g, '\n');
}

/**
 * Secondary canonical key for story dialogue matching: folds full-width ASCII digits/letters
 * (`０-９`, `Ａ-Ｚ`, `ａ-ｚ` -> half-width) and collapses consecutive dash (`─—―`) / ellipsis (`…`)
 * runs to fixed length so minor width/punctuation drift never drops unvoiced NPC/P lines.
 */
export function normalizeStoryPunctKey(str: string | null | undefined): string {
  return normalizeLookupText(str)
    .replace(/[\uFF10-\uFF19\uFF21-\uFF3A\uFF41-\uFF5A]/g, (ch) =>
      String.fromCharCode(ch.charCodeAt(0) - 0xfee0),
    )
    .replace(/[─—―]{2,}/g, '──')
    .replace(/…{2,}/g, '……');
}

export function stripBom(text: string): string {
  return text.charCodeAt(0) === 0xfeff ? text.slice(1) : text;
}

export function normalizeStoryPath(rawPath: string): string {
  return rawPath
    .trim()
    .replace(/^\/+/, '')
    .replace(/^assets\/json\//, '');
}

export function isStoryPath(rawPath: string): boolean {
  const norm = normalizeStoryPath(rawPath);
  return STORY_PATH_PREFIXES.some((prefix) => norm.startsWith(prefix));
}

export function isZeroPlaceholderId(id: string | null | undefined): boolean {
  return !id || /^0+$/.test(id.trim());
}

/**
 * Generates deterministic disambiguated IDs for duplicate non-zero line IDs within a single story,
 * matching the legacy biuuu/ShinyColors `uniqueStoryId` convention:
 * 1st occurrence -> `id`, 2nd -> `${id}-0`, 3rd -> `${id}-1`, ...
 */
export function createUniqueStoryIdGenerator(): (id: string | null | undefined) => string {
  const counts = new Map<string, number>();
  return (rawId) => {
    const id = rawId ? String(rawId).trim() : '';
    if (id && !isZeroPlaceholderId(id) && id !== 'select') {
      if (counts.has(id)) {
        const count = counts.get(id)!;
        counts.set(id, count + 1);
        return `${id}-${count}`;
      }
      counts.set(id, 0);
    }
    return id;
  };
}
