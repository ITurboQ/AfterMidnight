/**
 * The repository interfaces.
 *
 * This file is the contract the brief's "swap SQLite for FastAPI later" requirement rests on.
 * Every method is async even though the SQLite implementation is synchronous underneath — an
 * interface with sync methods cannot be implemented over HTTP without changing every call site,
 * which would defeat the whole exercise.
 *
 * Nothing here mentions SQL, tables, or fetch. A `FastApiSaveRepository` would implement the same
 * three methods and no screen would know.
 */

import type { SaveGame, Settings } from '../../types/game';
import type { ChapterId } from '../../types/story';

/** One decision, as recorded when it was taken. */
export interface LoggedChoice {
  chapter: ChapterId;
  node: string;
  option: string;
  /** The label as the player read it, so the log survives a content rewrite. */
  label: string;
  takenAt: number;
}

export interface SaveRepository {
  /** The current save, or null if the player has never made a character. */
  load(): Promise<SaveGame | null>;
  save(save: SaveGame): Promise<void>;
  /** Wipes progress. Used by "Reset all progress" and by the corrupted-save recovery. */
  clear(): Promise<void>;
  exists(): Promise<boolean>;
}

export interface SettingsRepository {
  load(): Promise<Settings>;
  save(settings: Settings): Promise<void>;
}

export interface ChoiceLogRepository {
  append(choice: LoggedChoice): Promise<void>;
  /** Every choice, newest first. Optionally narrowed to one chapter. */
  list(chapter?: ChapterId): Promise<LoggedChoice[]>;
  clear(): Promise<void>;
}

/** What the providers inject. One object, so adding a repository is one change, not five. */
export interface Repositories {
  saves: SaveRepository;
  settings: SettingsRepository;
  choices: ChoiceLogRepository;
  /**
   * Integrity check and recovery. Returns what was wrong, if anything — the error screen renders
   * this rather than guessing.
   */
  diagnose(): Promise<{ ok: boolean; problems: string[] }>;
  /** Rebuilds the database from empty. The last resort offered by the error screen. */
  rebuild(): Promise<void>;
}

export { createSqliteRepositories } from './sqlite';
