/**
 * Diary querying: search, filter and sort.
 *
 * This is the app's "meaningful interaction" mechanic and the home of its search requirement, so
 * the querying lives in the domain layer where it can be tested against fixed data rather than
 * inside a screen where it can only be tested by rendering one.
 */

import type { ChapterId, DiaryEntryDef, DiaryType, NpcId } from '../types/story';

export type DiarySort = 'newest' | 'oldest' | 'chapter' | 'title' | 'type';

export interface DiaryQuery {
  /** Free text, matched against title and body, case- and accent-insensitively. */
  search?: string;
  types?: DiaryType[];
  chapters?: ChapterId[];
  npcs?: NpcId[];
  sort?: DiarySort;
}

/** A collected entry: the static definition plus where it sits in the player's collection order. */
export interface CollectedEntry {
  def: DiaryEntryDef;
  /** Index in the player's `state.diary` array — the order they actually found things. */
  order: number;
}

const TYPE_ORDER: DiaryType[] = ['memory', 'person', 'place', 'item', 'phrase', 'decision'];

/**
 * Normalises text for searching.
 *
 * The story uses typographic punctuation — curly apostrophes in "don't", en dashes in ranges —
 * which a player typing on a phone keyboard will never reproduce. Folding both sides to plain
 * ASCII is what makes searching for "dont" find "don't".
 */
export function normalizeForSearch(input: string): string {
  return input
    .toLowerCase()
    .normalize('NFD')
    // Strip combining marks, so "cafe" matches "café".
    .replace(/[̀-ͯ]/g, '')
    .replace(/[‘’ʼ]/g, "'")
    .replace(/[“”]/g, '"')
    .replace(/[–—]/g, '-')
    .replace(/[^a-z0-9'"\-\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/** True when every whitespace-separated term in the query appears somewhere in the entry. */
export function matchesSearch(entry: DiaryEntryDef, search: string): boolean {
  const needle = normalizeForSearch(search);
  if (!needle) return true;

  const haystack = normalizeForSearch(`${entry.title} ${entry.body}`);
  // All terms must hit, so "photo 1997" narrows rather than widens.
  return needle.split(' ').every((term) => haystack.includes(term));
}

/**
 * Resolves the player's collected ids into entries, dropping any id with no definition.
 *
 * An unknown id is not an error worth crashing over: it is what a save from a future build looks
 * like after a downgrade, and silently omitting it leaves the rest of the diary readable.
 */
export function collectEntries(
  collectedIds: string[],
  definitions: Record<string, DiaryEntryDef>,
): CollectedEntry[] {
  const out: CollectedEntry[] = [];
  collectedIds.forEach((id, index) => {
    const def = definitions[id];
    if (def) out.push({ def, order: index });
  });
  return out;
}

/** Applies a query to the collected entries. Pure; the screen only renders what comes back. */
export function queryDiary(entries: CollectedEntry[], query: DiaryQuery): CollectedEntry[] {
  const { search, types, chapters, npcs, sort = 'newest' } = query;

  const filtered = entries.filter(({ def }) => {
    if (types && types.length > 0 && !types.includes(def.type)) return false;
    if (chapters && chapters.length > 0 && !chapters.includes(def.chapter)) return false;
    if (npcs && npcs.length > 0 && (!def.npc || !npcs.includes(def.npc))) return false;
    if (search && !matchesSearch(def, search)) return false;
    return true;
  });

  const sorted = [...filtered];
  switch (sort) {
    case 'newest':
      sorted.sort((a, b) => b.order - a.order);
      break;
    case 'oldest':
      sorted.sort((a, b) => a.order - b.order);
      break;
    case 'chapter':
      // Within a chapter, keep discovery order — that is the order the scene happened in.
      sorted.sort((a, b) => a.def.chapter.localeCompare(b.def.chapter) || a.order - b.order);
      break;
    case 'title':
      sorted.sort((a, b) => a.def.title.localeCompare(b.def.title));
      break;
    case 'type':
      sorted.sort(
        (a, b) =>
          TYPE_ORDER.indexOf(a.def.type) - TYPE_ORDER.indexOf(b.def.type) || a.order - b.order,
      );
      break;
  }
  return sorted;
}

/** Counts per type across everything collected, for the filter chips' badges. */
export function countByType(entries: CollectedEntry[]): Record<DiaryType, number> {
  const counts = {
    memory: 0,
    item: 0,
    person: 0,
    place: 0,
    phrase: 0,
    decision: 0,
  } as Record<DiaryType, number>;
  for (const { def } of entries) counts[def.type] += 1;
  return counts;
}

/** Human label for a diary type, used on chips and entry cards. */
export const DIARY_TYPE_LABEL: Record<DiaryType, string> = {
  memory: 'Memory',
  item: 'Item',
  person: 'Person',
  place: 'Place',
  phrase: 'Phrase',
  decision: 'Decision',
};
