/**
 * The chapter registry and the "load by chapter" boundary.
 *
 * `loadChapter` is deliberately async even though every chapter is already in the bundle. The
 * seam is what the brief calls content-gated loading: the Story screen shows its loading state
 * around this call, and if chapters later move to a downloaded pack or a lazy `import()`, the
 * screens do not change at all.
 */

import type { Chapter, ChapterId } from '../../types/story';
import { chapter1 } from './chapter1';
import { chapter2 } from './chapter2';
import { chapter3 } from './chapter3';
import { chapter4 } from './chapter4';

const REGISTRY: Record<ChapterId, Chapter> = {
  ch1: chapter1,
  ch2: chapter2,
  ch3: chapter3,
  ch4: chapter4,
};

/** Play order. The chapter-select screen renders in this order. */
export const CHAPTER_ORDER: ChapterId[] = ['ch1', 'ch2', 'ch3', 'ch4'];

/** Every chapter, for the content tests and the chapter-select cards. */
export const ALL_CHAPTERS: Chapter[] = CHAPTER_ORDER.map((id) => REGISTRY[id]);

/** Synchronous access, for tests and for anything that already knows the chapter is present. */
export function getChapter(id: ChapterId): Chapter {
  const chapter = REGISTRY[id];
  if (!chapter) throw new Error(`Unknown chapter "${id}".`);
  return chapter;
}

/**
 * Loads a chapter behind an async boundary.
 *
 * The one-frame yield is not padding: it lets the loading state paint before the story screen
 * does its first layout, so the transition into a chapter is a deliberate fade rather than a
 * flash of an empty scene.
 */
export async function loadChapter(id: ChapterId): Promise<Chapter> {
  const chapter = REGISTRY[id];
  if (!chapter) throw new Error(`Unknown chapter "${id}".`);
  await new Promise((resolve) => setTimeout(resolve, 0));
  return chapter;
}

export { chapter1, chapter2, chapter3, chapter4 };
