/**
 * Player-facing state: the avatar the character creator builds, and the mutable game state the
 * story engine walks over.
 */

import type { ChapterId, LocationId, NpcId, SceneRef } from './story';

/* ------------------------------------------------------------------ *
 * The player character
 * ------------------------------------------------------------------ */

export type Gender = 'woman' | 'man' | 'unspecified';

/**
 * Appearance options. These are ids into the palettes and shape tables in
 * `src/content/appearance.ts` — the portrait is drawn from them at render time, so a change
 * here recolours every portrait in the game with no asset step.
 */
export interface Appearance {
  gender: Gender;
  skinTone: string;
  hairStyle: string;
  hairColor: string;
  eyeColor: string;
  outfit: string;
  accessory: string;
}

export interface PlayerCharacter {
  name: string;
  appearance: Appearance;
}

/* ------------------------------------------------------------------ *
 * Game state
 * ------------------------------------------------------------------ */

/**
 * Everything a save file holds, other than the character and the settings.
 *
 * Kept as a plain, serialisable object with no class instances or Dates, so the repository can
 * write it to SQLite and a future FastAPI backend can accept the same shape as JSON without a
 * translation layer.
 */
export interface GameState {
  flags: Record<string, boolean>;
  /** Signed, clamped by the engine to [-5, 10]. */
  trust: Record<NpcId, number>;
  warmth: Record<NpcId, number>;
  /** Diary entry ids the player has collected, in the order they were found. */
  diary: string[];
  met: NpcId[];
  locations: LocationId[];
  /** In-fiction clock as minutes since midnight. 13 is the one that matters. */
  clock: number;
  chaptersDone: ChapterId[];
}

/** Where the player is in the story right now. */
export interface StoryPosition {
  chapter: ChapterId;
  node: string;
  /**
   * The scene in force at that node.
   *
   * Stored because a scene is set by whichever earlier node last changed it and then carried
   * forward — so re-entering a node in isolation cannot know what the backdrop should be. Without
   * this, Continue resumed onto a black screen until the story happened to reach a node that set
   * a scene of its own.
   */
  scene?: SceneRef | null;
}

/**
 * A complete save. `position` being null means the player has a character but has not started
 * (or has finished and returned to the menu).
 */
export interface SaveGame {
  character: PlayerCharacter;
  state: GameState;
  position: StoryPosition | null;
  /** Epoch millis of the last write, shown on the Continue card. */
  updatedAt: number;
}

/* ------------------------------------------------------------------ *
 * Settings
 * ------------------------------------------------------------------ */

/** Milliseconds per character in the typewriter reveal. `instant` skips the reveal entirely. */
export type TextSpeed = 'slow' | 'normal' | 'fast' | 'instant';

export interface Settings {
  ambienceEnabled: boolean;
  effectsEnabled: boolean;
  hapticsEnabled: boolean;
  textSpeed: TextSpeed;
  /** Reduces the rain/fog layers for readability and for lower-end devices. */
  reducedMotion: boolean;
}

export const DEFAULT_SETTINGS: Settings = {
  ambienceEnabled: true,
  effectsEnabled: true,
  hapticsEnabled: true,
  textSpeed: 'normal',
  reducedMotion: false,
};

/** Characters per second implied by each speed; `instant` is handled before this is read. */
export const TEXT_SPEED_MS: Record<TextSpeed, number> = {
  slow: 45,
  normal: 24,
  fast: 12,
  instant: 0,
};
