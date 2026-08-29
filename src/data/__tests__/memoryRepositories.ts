/**
 * An in-memory implementation of `Repositories`.
 *
 * Two jobs. It backs the render test — sql.js cannot load its WebAssembly under the `jest-expo`
 * environment, and the data layer already has its own suite running against real SQLite on Node,
 * so the render test does not need a database engine to prove that screens mount.
 *
 * It is also the cheapest possible demonstration that the repository seam is real: this file
 * implements the same interface the app runs on, in about eighty lines, with no SQL anywhere. A
 * FastAPI-backed implementation would sit here too.
 */

import { DEFAULT_SETTINGS, type SaveGame, type Settings } from '../../types/game';
import type { ChapterId } from '../../types/story';
import type { LoggedChoice, Repositories } from '../repositories';

export interface MemoryRepositories extends Repositories {
  /** Forces `diagnose()` to report these problems, for testing the recovery flow. */
  breakWith: (problems: string[]) => void;
}

export function createMemoryRepositories(): MemoryRepositories {
  let save: SaveGame | null = null;
  let settings: Settings = { ...DEFAULT_SETTINGS };
  let choices: LoggedChoice[] = [];
  let problems: string[] = [];

  return {
    saves: {
      async load() {
        // Cloned on the way out, so a caller mutating what it got cannot corrupt the store —
        // the SQLite implementation has this property for free and the fake must match it.
        return save ? structuredClone(save) : null;
      },
      async save(next) {
        save = structuredClone(next);
      },
      async clear() {
        save = null;
      },
      async exists() {
        return save !== null;
      },
    },

    settings: {
      async load() {
        return { ...settings };
      },
      async save(next) {
        settings = { ...next };
      },
    },

    choices: {
      async append(choice) {
        choices.push({ ...choice });
      },
      async list(chapter?: ChapterId) {
        const filtered = chapter ? choices.filter((c) => c.chapter === chapter) : choices;
        // Newest first, matching the SQL implementation's `ORDER BY id DESC`.
        return [...filtered].reverse();
      },
      async clear() {
        choices = [];
      },
    },

    async diagnose() {
      return { ok: problems.length === 0, problems: [...problems] };
    },

    async rebuild() {
      save = null;
      choices = [];
      settings = { ...DEFAULT_SETTINGS };
      problems = [];
    },

    breakWith(next) {
      problems = next;
    },
  };
}
