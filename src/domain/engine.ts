/**
 * The story engine.
 *
 * Three jobs, all pure:
 *
 *   1. `evaluate`  — decide whether a condition holds against game state
 *   2. `applyEffects` — fold a list of effects into a new state
 *   3. `advance`   — walk from one node to the next, resolving jumps and applying effects
 *
 * No React, no storage, no async. The screens call `advance` and persist whatever comes back;
 * the tests call the same function with hand-built state and assert on the result.
 */

import type { GameState } from '../types/game';
import type {
  Chapter,
  ChoiceNode,
  ChoiceOption,
  Condition,
  Effect,
  SceneRef,
  StoryNode,
} from '../types/story';
import { clampRelationship, isAnomalyMinute, normalizeClock } from './state';

/* ------------------------------------------------------------------ *
 * Conditions
 * ------------------------------------------------------------------ */

/**
 * Evaluates a condition against state.
 *
 * The switch is exhaustive over the `Condition` union: adding a new kind without teaching this
 * function to read it is a compile error, not a condition that silently evaluates false and
 * quietly locks a branch nobody can reach.
 */
export function evaluate(condition: Condition, state: GameState): boolean {
  switch (condition.kind) {
    case 'flag': {
      const expected = condition.value ?? true;
      return (state.flags[condition.flag] ?? false) === expected;
    }
    case 'trust': {
      const value = state.trust[condition.npc] ?? 0;
      if (condition.min !== undefined && value < condition.min) return false;
      if (condition.max !== undefined && value > condition.max) return false;
      return true;
    }
    case 'warmth': {
      const value = state.warmth[condition.npc] ?? 0;
      if (condition.min !== undefined && value < condition.min) return false;
      if (condition.max !== undefined && value > condition.max) return false;
      return true;
    }
    case 'diary':
      return state.diary.includes(condition.entry);
    case 'met':
      return state.met.includes(condition.npc);
    case 'chapterDone':
      return state.chaptersDone.includes(condition.chapter);
    case 'clockAt':
      return normalizeClock(state.clock) === normalizeClock(condition.minute);
    case 'all':
      return condition.of.every((c) => evaluate(c, state));
    case 'any':
      return condition.of.some((c) => evaluate(c, state));
    case 'not':
      return !evaluate(condition.of, state);
  }
}

/* ------------------------------------------------------------------ *
 * Effects
 * ------------------------------------------------------------------ */

/**
 * What an effect did, so the UI can react to it: a diary entry sliding in, a relationship meter
 * ticking, the clock snapping back to 00:13. Without this the screen would have to diff two
 * states to find out what just happened.
 */
export type EngineEvent =
  | { kind: 'diary'; entry: string }
  | { kind: 'relationship'; npc: string; axis: 'trust' | 'warmth'; delta: number }
  | { kind: 'met'; npc: string }
  | { kind: 'location'; location: string }
  | { kind: 'anomaly'; minute: number };

/** Applies one effect, returning a new state and whatever the UI should be told about. */
export function applyEffect(
  state: GameState,
  effect: Effect,
): { state: GameState; events: EngineEvent[] } {
  const events: EngineEvent[] = [];

  switch (effect.kind) {
    case 'flag':
      return {
        state: { ...state, flags: { ...state.flags, [effect.flag]: effect.value } },
        events,
      };

    case 'trust':
    case 'warmth': {
      const axis = effect.kind;
      const current = state[axis][effect.npc] ?? 0;
      const next = clampRelationship(current + effect.delta);
      // Report the delta that actually landed, not the one requested — a meter that animates a
      // +3 when the value was already at the ceiling is lying to the player.
      if (next !== current) {
        events.push({ kind: 'relationship', npc: effect.npc, axis, delta: next - current });
      }
      return {
        state: { ...state, [axis]: { ...state[axis], [effect.npc]: next } },
        events,
      };
    }

    case 'diary': {
      if (state.diary.includes(effect.entry)) return { state, events };
      events.push({ kind: 'diary', entry: effect.entry });
      return { state: { ...state, diary: [...state.diary, effect.entry] }, events };
    }

    case 'meet': {
      if (state.met.includes(effect.npc)) return { state, events };
      events.push({ kind: 'met', npc: effect.npc });
      return { state: { ...state, met: [...state.met, effect.npc] }, events };
    }

    case 'location': {
      if (state.locations.includes(effect.location)) return { state, events };
      events.push({ kind: 'location', location: effect.location });
      return { state: { ...state, locations: [...state.locations, effect.location] }, events };
    }

    case 'clock': {
      const base = effect.set !== undefined ? effect.set : state.clock + (effect.advance ?? 0);
      const clock = normalizeClock(base);
      // The hook: crossing into 00:13 is an event the scene reacts to, however it got there.
      if (isAnomalyMinute(clock) && !isAnomalyMinute(state.clock)) {
        events.push({ kind: 'anomaly', minute: clock });
      }
      return { state: { ...state, clock }, events };
    }
  }
}

/** Folds a list of effects left to right. Order matters: later effects see earlier ones. */
export function applyEffects(
  state: GameState,
  effects: Effect[] | undefined,
): { state: GameState; events: EngineEvent[] } {
  if (!effects || effects.length === 0) return { state, events: [] };

  let next = state;
  const events: EngineEvent[] = [];
  for (const effect of effects) {
    const result = applyEffect(next, effect);
    next = result.state;
    events.push(...result.events);
  }
  return { state: next, events };
}

/* ------------------------------------------------------------------ *
 * Choice visibility
 * ------------------------------------------------------------------ */

export interface ResolvedOption {
  option: ChoiceOption;
  /** False when the option's condition fails. Locked options are shown, but not selectable. */
  available: boolean;
}

/**
 * Which options a choice node should render.
 *
 * An option whose condition fails is normally shown greyed with `lockedHint`, because a visible
 * locked door tells the player their choices mattered. Options marked `hidden` disappear
 * instead — used where revealing the door would itself be a spoiler.
 */
export function resolveOptions(node: ChoiceNode, state: GameState): ResolvedOption[] {
  const resolved: ResolvedOption[] = [];
  for (const option of node.options) {
    const available = option.condition ? evaluate(option.condition, state) : true;
    if (!available && option.hidden) continue;
    resolved.push({ option, available });
  }
  return resolved;
}

/* ------------------------------------------------------------------ *
 * Walking the graph
 * ------------------------------------------------------------------ */

/** Guard against a content bug turning into a hung screen. */
const MAX_JUMP_DEPTH = 32;

export interface StepResult {
  state: GameState;
  /** The node to render. Null only when the chapter has ended. */
  node: StoryNode | null;
  events: EngineEvent[];
  /** The scene in force, carried forward from the most recent node that set one. */
  scene: SceneRef | null;
  /** True when the walk reached an `end` node. */
  finished: boolean;
}

/**
 * Enters a node: applies its effects, then resolves `jump` chains until it lands on something
 * the player can actually see.
 *
 * Jumps are resolved here rather than in the screen so that a chain of them — the pattern for
 * "route by relationship, then route again by flag" — costs one render, not one per hop.
 */
export function enterNode(
  chapter: Chapter,
  nodeId: string,
  state: GameState,
  incomingScene: SceneRef | null = null,
): StepResult {
  let current = state;
  const events: EngineEvent[] = [];
  let scene = incomingScene;
  let id = nodeId;

  for (let depth = 0; depth <= MAX_JUMP_DEPTH; depth += 1) {
    const node = chapter.nodes[id];
    if (!node) {
      throw new Error(
        `Story engine: chapter "${chapter.id}" has no node "${id}". ` +
          `This is a content bug — run the content tests.`,
      );
    }

    if (node.scene) scene = node.scene;

    const applied = applyEffects(current, node.effects);
    current = applied.state;
    events.push(...applied.events);

    if (node.type === 'jump') {
      const branch = node.branches.find((b) => evaluate(b.condition, current));
      id = branch ? branch.next : node.fallback;
      continue;
    }

    return {
      state: current,
      node,
      events,
      scene,
      finished: node.type === 'end',
    };
  }

  throw new Error(
    `Story engine: jump chain from "${nodeId}" in chapter "${chapter.id}" exceeded ` +
      `${MAX_JUMP_DEPTH} hops. A jump cycle is almost certainly the cause.`,
  );
}

/**
 * Advances past the current node.
 *
 * For a choice node the caller must pass the chosen option id; for everything else the node's
 * own `next` decides. The chosen option's effects land *before* the next node is entered, which
 * is what lets a choice gate the very jump that immediately follows it.
 */
export function advance(
  chapter: Chapter,
  node: StoryNode,
  state: GameState,
  optionId?: string,
  scene: SceneRef | null = null,
): StepResult {
  if (node.type === 'end') {
    return { state, node, events: [], scene, finished: true };
  }

  if (node.type === 'choice') {
    if (!optionId) {
      throw new Error(`Story engine: node "${node.id}" is a choice and needs an option id.`);
    }
    const option = node.options.find((o) => o.id === optionId);
    if (!option) {
      throw new Error(`Story engine: node "${node.id}" has no option "${optionId}".`);
    }
    if (option.condition && !evaluate(option.condition, state)) {
      throw new Error(
        `Story engine: option "${optionId}" on node "${node.id}" is locked and cannot be taken.`,
      );
    }

    const applied = applyEffects(state, option.effects);
    const result = enterNode(chapter, option.next, applied.state, scene);
    return { ...result, events: [...applied.events, ...result.events] };
  }

  if (node.type === 'jump') {
    // `enterNode` never returns a jump, so reaching one here means the caller built a result by
    // hand. Resolve it rather than failing: the fallback is always a real node.
    return enterNode(chapter, node.id, state, scene);
  }

  return enterNode(chapter, node.next, state, scene);
}

/** Starts a chapter from its entry node. */
export function startChapter(chapter: Chapter, state: GameState): StepResult {
  return enterNode(chapter, chapter.entry, state, null);
}

/** Whether a chapter can be selected, per its `requires` condition. */
export function isChapterAvailable(chapter: Chapter, state: GameState): boolean {
  return chapter.requires ? evaluate(chapter.requires, state) : true;
}
