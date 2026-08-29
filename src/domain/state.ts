/**
 * Game-state construction and the rules that keep it well-formed.
 *
 * Every function here is pure and returns a new object. The engine never mutates the state it is
 * handed, which is what makes "apply these effects, then decide whether to persist" possible and
 * what makes the reducer trivially testable.
 */

import type { GameState } from '../types/game';
import type { ChapterId, LocationId, NpcId } from '../types/story';

export const NPC_IDS: readonly NpcId[] = ['ellis', 'margo', 'ruth'] as const;

/**
 * Relationship bounds.
 *
 * Asymmetric on purpose: a character can be warmed further than they can be soured. Hostility
 * bottoms out quickly because a permanently unreachable NPC makes a chapter unwinnable, while
 * affection has room to grow across four chapters.
 */
export const RELATIONSHIP_MIN = -5;
export const RELATIONSHIP_MAX = 10;

/** The minute the whole game turns around. */
export const ANOMALY_MINUTE = 13;

/** Minutes in a day, for clock wrapping. */
const DAY_MINUTES = 24 * 60;

export function clampRelationship(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.max(RELATIONSHIP_MIN, Math.min(RELATIONSHIP_MAX, Math.round(value)));
}

/** Wraps a clock reading into [0, 1439]. Negative values wrap backwards, as a rewind should. */
export function normalizeClock(minute: number): number {
  if (!Number.isFinite(minute)) return 0;
  const wrapped = Math.round(minute) % DAY_MINUTES;
  return wrapped < 0 ? wrapped + DAY_MINUTES : wrapped;
}

/** `0` -> `"00:00"`, `13` -> `"00:13"`. */
export function formatClock(minute: number): string {
  const m = normalizeClock(minute);
  const hh = Math.floor(m / 60);
  const mm = m % 60;
  return `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}`;
}

/** The hook: the city misbehaves at 00:13 and only at 00:13. */
export function isAnomalyMinute(minute: number): boolean {
  return normalizeClock(minute) === ANOMALY_MINUTE;
}

/** A brand-new game. The clock starts at midnight — chapter one is called "00:00" for a reason. */
export function createInitialState(): GameState {
  return {
    flags: {},
    trust: { ellis: 0, margo: 0, ruth: 0 },
    warmth: { ellis: 0, margo: 0, ruth: 0 },
    diary: [],
    met: [],
    locations: ['nightStreet'],
    clock: 0,
    chaptersDone: [],
  };
}

/**
 * Repairs a state object of unknown provenance into a valid one.
 *
 * This is the load path for every save, not a special case for corruption: a save written by an
 * older build is exactly as untrusted as a truncated one. Anything missing gets a default,
 * anything out of range gets clamped, and anything of the wrong type gets replaced. The result
 * is always playable, which is what turns "corrupted save" from a crash into a recoverable state
 * the error screen can talk about.
 */
export function reconcileState(raw: unknown): { state: GameState; repaired: boolean } {
  const base = createInitialState();
  if (!raw || typeof raw !== 'object') {
    return { state: base, repaired: true };
  }

  const input = raw as Partial<GameState>;
  let repaired = false;

  const flags: Record<string, boolean> = {};
  if (input.flags && typeof input.flags === 'object') {
    for (const [key, value] of Object.entries(input.flags)) {
      if (typeof value === 'boolean') flags[key] = value;
      else repaired = true;
    }
  } else if (input.flags !== undefined) {
    repaired = true;
  }

  const readAxis = (axis: unknown): Record<NpcId, number> => {
    const out = { ellis: 0, margo: 0, ruth: 0 } as Record<NpcId, number>;
    if (!axis || typeof axis !== 'object') {
      if (axis !== undefined) repaired = true;
      return out;
    }
    for (const npc of NPC_IDS) {
      const value = (axis as Record<string, unknown>)[npc];
      if (typeof value === 'number' && Number.isFinite(value)) {
        const clamped = clampRelationship(value);
        if (clamped !== value) repaired = true;
        out[npc] = clamped;
      } else if (value !== undefined) {
        repaired = true;
      }
    }
    return out;
  };

  const readIdList = <T extends string>(list: unknown, valid?: readonly T[]): T[] => {
    if (!Array.isArray(list)) {
      if (list !== undefined) repaired = true;
      return [];
    }
    const out: T[] = [];
    for (const item of list) {
      if (typeof item !== 'string') {
        repaired = true;
        continue;
      }
      if (valid && !valid.includes(item as T)) {
        repaired = true;
        continue;
      }
      if (!out.includes(item as T)) out.push(item as T);
    }
    return out;
  };

  const clock =
    typeof input.clock === 'number' && Number.isFinite(input.clock)
      ? normalizeClock(input.clock)
      : ((repaired = input.clock !== undefined || repaired), 0);

  const state: GameState = {
    flags,
    trust: readAxis(input.trust),
    warmth: readAxis(input.warmth),
    diary: readIdList<string>(input.diary),
    met: readIdList<NpcId>(input.met, NPC_IDS),
    locations: readIdList<LocationId>(input.locations),
    clock,
    chaptersDone: readIdList<ChapterId>(input.chaptersDone, ['ch1', 'ch2', 'ch3', 'ch4']),
  };

  // The opening street is always known; a save that lost it would render an empty backdrop.
  if (!state.locations.includes('nightStreet')) {
    state.locations = ['nightStreet', ...state.locations];
  }

  return { state, repaired };
}

/** Relationship strength as a 0..1 fraction, for meters. */
export function relationshipFraction(value: number): number {
  const span = RELATIONSHIP_MAX - RELATIONSHIP_MIN;
  return (clampRelationship(value) - RELATIONSHIP_MIN) / span;
}

/** A short human label for a relationship value, shown on the Characters screen. */
export function relationshipLabel(trust: number, warmth: number): string {
  const total = clampRelationship(trust) + clampRelationship(warmth);
  if (total >= 12) return 'Bonded';
  if (total >= 7) return 'Trusted';
  if (total >= 3) return 'Warming';
  if (total >= -1) return 'Uncertain';
  if (total >= -5) return 'Guarded';
  return 'Hostile';
}
