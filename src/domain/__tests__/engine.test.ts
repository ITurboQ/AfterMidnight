/**
 * Story-engine behaviour.
 *
 * Conditions, effects, and the graph walk. The interesting tests are at the bottom: they play the
 * shipped chapters programmatically and assert that the relationship-gated branches the brief
 * requires are genuinely reachable — not just present in the data.
 */

import {
  advance,
  applyEffect,
  applyEffects,
  enterNode,
  evaluate,
  isChapterAvailable,
  resolveOptions,
  startChapter,
} from '../engine';
import {
  ANOMALY_MINUTE,
  clampRelationship,
  createInitialState,
  formatClock,
  isAnomalyMinute,
  normalizeClock,
  reconcileState,
  relationshipLabel,
  RELATIONSHIP_MAX,
  RELATIONSHIP_MIN,
} from '../state';
import { getChapter } from '../../content/chapters';
import { ELLIS_INSIDE_TRUST } from '../../content/chapters/chapter3';
import { MARGO_CONFESSION_WARMTH } from '../../content/chapters/chapter4';
import type { GameState } from '../../types/game';
import type { Chapter, ChapterId, ChoiceNode, StoryNode } from '../../types/story';

/** Marks chapters complete without widening the literal ids to `string[]`. */
const done = (state: GameState, ...ids: ChapterId[]): GameState => ({ ...state, chaptersDone: ids });

const base = (): GameState => createInitialState();

describe('conditions', () => {
  it('reads flags, defaulting an unset flag to false', () => {
    const state = { ...base(), flags: { seen: true } };
    expect(evaluate({ kind: 'flag', flag: 'seen' }, state)).toBe(true);
    expect(evaluate({ kind: 'flag', flag: 'seen', value: false }, state)).toBe(false);
    expect(evaluate({ kind: 'flag', flag: 'never', value: false }, state)).toBe(true);
    expect(evaluate({ kind: 'flag', flag: 'never' }, state)).toBe(false);
  });

  it('applies min and max bounds on relationships', () => {
    const state = { ...base(), trust: { ellis: 5, margo: 0, ruth: -3 } };
    expect(evaluate({ kind: 'trust', npc: 'ellis', min: 4 }, state)).toBe(true);
    expect(evaluate({ kind: 'trust', npc: 'ellis', min: 6 }, state)).toBe(false);
    expect(evaluate({ kind: 'trust', npc: 'ruth', max: -1 }, state)).toBe(true);
    expect(evaluate({ kind: 'trust', npc: 'ellis', min: 4, max: 5 }, state)).toBe(true);
    expect(evaluate({ kind: 'trust', npc: 'ellis', min: 1, max: 4 }, state)).toBe(false);
  });

  it('reads diary possession, met NPCs and finished chapters', () => {
    const state: GameState = {
      ...base(),
      diary: ['d_ticket'],
      met: ['ellis'],
      chaptersDone: ['ch1'],
    };
    expect(evaluate({ kind: 'diary', entry: 'd_ticket' }, state)).toBe(true);
    expect(evaluate({ kind: 'diary', entry: 'd_key' }, state)).toBe(false);
    expect(evaluate({ kind: 'met', npc: 'ellis' }, state)).toBe(true);
    expect(evaluate({ kind: 'met', npc: 'ruth' }, state)).toBe(false);
    expect(evaluate({ kind: 'chapterDone', chapter: 'ch1' }, state)).toBe(true);
    expect(evaluate({ kind: 'chapterDone', chapter: 'ch2' }, state)).toBe(false);
  });

  it('matches the clock exactly', () => {
    const state = { ...base(), clock: 13 };
    expect(evaluate({ kind: 'clockAt', minute: 13 }, state)).toBe(true);
    expect(evaluate({ kind: 'clockAt', minute: 14 }, state)).toBe(false);
  });

  it('composes with all, any and not', () => {
    const state = { ...base(), flags: { a: true, b: false } };
    const a = { kind: 'flag', flag: 'a' } as const;
    const b = { kind: 'flag', flag: 'b' } as const;
    expect(evaluate({ kind: 'all', of: [a, b] }, state)).toBe(false);
    expect(evaluate({ kind: 'any', of: [a, b] }, state)).toBe(true);
    expect(evaluate({ kind: 'not', of: b }, state)).toBe(true);
    expect(evaluate({ kind: 'all', of: [a, { kind: 'not', of: b }] }, state)).toBe(true);
  });
});

describe('effects', () => {
  it('sets flags without mutating the input state', () => {
    const state = base();
    const { state: next } = applyEffect(state, { kind: 'flag', flag: 'x', value: true });
    expect(next.flags.x).toBe(true);
    expect(state.flags.x).toBeUndefined();
  });

  it('clamps relationships and reports the delta that actually landed', () => {
    const state = { ...base(), trust: { ellis: RELATIONSHIP_MAX - 1, margo: 0, ruth: 0 } };
    const { state: next, events } = applyEffect(state, { kind: 'trust', npc: 'ellis', delta: 5 });
    expect(next.trust.ellis).toBe(RELATIONSHIP_MAX);
    // Requested +5, but only +1 was available before the ceiling.
    expect(events).toEqual([{ kind: 'relationship', npc: 'ellis', axis: 'trust', delta: 1 }]);
  });

  it('emits no relationship event when the value cannot move', () => {
    const state = { ...base(), warmth: { ellis: RELATIONSHIP_MIN, margo: 0, ruth: 0 } };
    const { events } = applyEffect(state, { kind: 'warmth', npc: 'ellis', delta: -3 });
    expect(events).toEqual([]);
  });

  it('does not award the same diary entry twice', () => {
    const first = applyEffect(base(), { kind: 'diary', entry: 'd_waking' });
    expect(first.events).toHaveLength(1);
    const second = applyEffect(first.state, { kind: 'diary', entry: 'd_waking' });
    expect(second.events).toEqual([]);
    expect(second.state.diary).toEqual(['d_waking']);
  });

  it('records diary entries in discovery order', () => {
    const { state } = applyEffects(base(), [
      { kind: 'diary', entry: 'a' },
      { kind: 'diary', entry: 'b' },
      { kind: 'diary', entry: 'c' },
    ]);
    expect(state.diary).toEqual(['a', 'b', 'c']);
  });

  it('raises an anomaly event when the clock lands on 00:13', () => {
    const { state, events } = applyEffect(base(), { kind: 'clock', set: ANOMALY_MINUTE });
    expect(state.clock).toBe(13);
    expect(events).toEqual([{ kind: 'anomaly', minute: 13 }]);
  });

  it('does not re-raise the anomaly while the clock is already at 00:13', () => {
    const at13 = { ...base(), clock: 13 };
    const { events } = applyEffect(at13, { kind: 'clock', set: 13 });
    expect(events).toEqual([]);
  });

  it('wraps the clock across midnight in both directions', () => {
    expect(normalizeClock(1440)).toBe(0);
    expect(normalizeClock(1453)).toBe(13);
    expect(normalizeClock(-10)).toBe(1430);
  });

  it('formats the clock as HH:MM', () => {
    expect(formatClock(0)).toBe('00:00');
    expect(formatClock(13)).toBe('00:13');
    expect(formatClock(75)).toBe('01:15');
    expect(formatClock(1439)).toBe('23:59');
  });

  it('folds effects left to right so later effects see earlier ones', () => {
    const { state } = applyEffects(base(), [
      { kind: 'trust', npc: 'ellis', delta: 3 },
      { kind: 'trust', npc: 'ellis', delta: 2 },
    ]);
    expect(state.trust.ellis).toBe(5);
  });
});

describe('graph walking', () => {
  const chapter: Chapter = {
    id: 'ch1',
    index: 1,
    title: 'test',
    subtitle: '',
    entry: 'a',
    nodes: {
      a: { id: 'a', type: 'narration', text: 'one', next: 'j' },
      j: {
        id: 'j',
        type: 'jump',
        branches: [{ condition: { kind: 'flag', flag: 'go' }, next: 'b' }],
        fallback: 'c',
      },
      b: { id: 'b', type: 'narration', text: 'branch', next: 'end' },
      c: { id: 'c', type: 'narration', text: 'fallback', next: 'end' },
      end: { id: 'end', type: 'end', text: 'done' },
    },
  };

  it('resolves a jump without the caller ever seeing it', () => {
    const result = enterNode(chapter, 'j', base());
    expect(result.node?.id).toBe('c');
    expect(result.node?.type).toBe('narration');
  });

  it('takes a jump branch when its condition holds', () => {
    const result = enterNode(chapter, 'j', { ...base(), flags: { go: true } });
    expect(result.node?.id).toBe('b');
  });

  it('carries the scene forward until a node changes it', () => {
    const scened: Chapter = {
      ...chapter,
      nodes: {
        ...chapter.nodes,
        a: {
          id: 'a',
          type: 'narration',
          text: 'one',
          scene: { location: 'cafe', weather: 'rain' },
          next: 'c',
        },
      },
    };
    const first = enterNode(scened, 'a', base());
    expect(first.scene?.location).toBe('cafe');
    // `c` sets no scene of its own, so the cafe stays in force.
    const second = advance(scened, first.node as StoryNode, first.state, undefined, first.scene);
    expect(second.scene?.location).toBe('cafe');
  });

  it('flags the end of a chapter', () => {
    const result = enterNode(chapter, 'end', base());
    expect(result.finished).toBe(true);
  });

  it('throws a useful error for a missing node rather than rendering nothing', () => {
    const broken: Chapter = {
      ...chapter,
      nodes: { a: { id: 'a', type: 'narration', text: 'x', next: 'nowhere' } },
    };
    // Entering `a` is fine — the dangling reference only bites when the walk follows it.
    const first = enterNode(broken, 'a', base());
    expect(() => advance(broken, first.node as StoryNode, first.state)).toThrow(/no node "nowhere"/);
  });

  it('refuses to loop forever on a jump cycle', () => {
    const cyclic: Chapter = {
      ...chapter,
      entry: 'j1',
      nodes: {
        j1: { id: 'j1', type: 'jump', branches: [], fallback: 'j2' },
        j2: { id: 'j2', type: 'jump', branches: [], fallback: 'j1' },
      },
    };
    expect(() => startChapter(cyclic, base())).toThrow(/jump cycle/);
  });
});

describe('choices', () => {
  const node: ChoiceNode = {
    id: 'pick',
    type: 'choice',
    options: [
      { id: 'open', label: 'Always', next: 'a' },
      {
        id: 'locked',
        label: 'Needs trust',
        condition: { kind: 'trust', npc: 'ellis', min: 5 },
        lockedHint: 'Not yet.',
        next: 'b',
      },
      {
        id: 'secret',
        label: 'Hidden',
        condition: { kind: 'flag', flag: 'secret' },
        hidden: true,
        next: 'c',
      },
    ],
  };
  const chapter: Chapter = {
    id: 'ch1',
    index: 1,
    title: '',
    subtitle: '',
    entry: 'pick',
    nodes: {
      pick: node,
      a: { id: 'a', type: 'end', text: 'a' },
      b: { id: 'b', type: 'end', text: 'b' },
      c: { id: 'c', type: 'end', text: 'c' },
    },
  };

  it('shows locked options greyed but hides hidden ones', () => {
    const resolved = resolveOptions(node, base());
    expect(resolved.map((r) => r.option.id)).toEqual(['open', 'locked']);
    expect(resolved.find((r) => r.option.id === 'locked')?.available).toBe(false);
  });

  it('reveals a hidden option once its condition holds', () => {
    const resolved = resolveOptions(node, { ...base(), flags: { secret: true } });
    expect(resolved.map((r) => r.option.id)).toEqual(['open', 'locked', 'secret']);
  });

  it('refuses to take a locked option', () => {
    expect(() => advance(chapter, node, base(), 'locked')).toThrow(/locked/);
  });

  it('applies the chosen option effects before entering the next node', () => {
    const withTrust = { ...base(), trust: { ellis: 5, margo: 0, ruth: 0 } };
    const result = advance(chapter, node, withTrust, 'locked');
    expect(result.node?.id).toBe('b');
  });

  it('demands an option id for a choice node', () => {
    expect(() => advance(chapter, node, base())).toThrow(/needs an option id/);
  });
});

describe('save reconciliation', () => {
  it('returns a playable state from garbage', () => {
    for (const junk of [null, undefined, 42, 'nope', [], { flags: 'no' }]) {
      const { state } = reconcileState(junk);
      expect(state.trust.ellis).toBe(0);
      expect(state.locations).toContain('nightStreet');
      expect(Array.isArray(state.diary)).toBe(true);
    }
  });

  it('flags that a repair happened, so the UI can tell the player', () => {
    expect(reconcileState(null).repaired).toBe(true);
    expect(reconcileState({ trust: { ellis: 999 } }).repaired).toBe(true);
  });

  it('accepts a clean state unchanged and reports no repair', () => {
    const clean = createInitialState();
    const { state, repaired } = reconcileState(clean);
    expect(repaired).toBe(false);
    expect(state).toEqual(clean);
  });

  it('clamps out-of-range relationships rather than rejecting the save', () => {
    const { state } = reconcileState({ ...createInitialState(), trust: { ellis: 500, margo: -500, ruth: 3 } });
    expect(state.trust.ellis).toBe(RELATIONSHIP_MAX);
    expect(state.trust.margo).toBe(RELATIONSHIP_MIN);
    expect(state.trust.ruth).toBe(3);
  });

  it('drops unknown chapter and npc ids', () => {
    const { state } = reconcileState({
      ...createInitialState(),
      chaptersDone: ['ch1', 'ch99'],
      met: ['ellis', 'nobody'],
    });
    expect(state.chaptersDone).toEqual(['ch1']);
    expect(state.met).toEqual(['ellis']);
  });

  it('restores the opening street if a save lost it', () => {
    const { state } = reconcileState({ ...createInitialState(), locations: [] });
    expect(state.locations).toContain('nightStreet');
  });
});

describe('relationship presentation', () => {
  it('clamps to the documented bounds', () => {
    expect(clampRelationship(99)).toBe(RELATIONSHIP_MAX);
    expect(clampRelationship(-99)).toBe(RELATIONSHIP_MIN);
    expect(clampRelationship(NaN)).toBe(0);
  });

  it('labels the extremes distinctly', () => {
    expect(relationshipLabel(10, 10)).toBe('Bonded');
    expect(relationshipLabel(-5, -5)).toBe('Hostile');
    expect(relationshipLabel(0, 0)).toBe('Uncertain');
  });
});

/* ------------------------------------------------------------------ *
 * The brief's branching requirements, played for real
 * ------------------------------------------------------------------ */

/**
 * Plays a chapter start to finish, taking the first available option at each choice unless
 * `picks` names one for that node. Returns the final state plus every node visited.
 */
function play(
  chapterId: Parameters<typeof getChapter>[0],
  startState: GameState,
  picks: Record<string, string> = {},
): { state: GameState; visited: string[] } {
  const chapter = getChapter(chapterId);
  let step = startChapter(chapter, startState);
  const visited: string[] = [];

  for (let guard = 0; guard < 500; guard += 1) {
    const node = step.node;
    if (!node) break;
    visited.push(node.id);
    if (step.finished) break;

    if (node.type === 'choice') {
      const options = resolveOptions(node, step.state).filter((o) => o.available);
      const wanted = picks[node.id];
      const chosen = wanted
        ? options.find((o) => o.option.id === wanted)
        : options[0];
      if (!chosen) throw new Error(`No available option on ${node.id} (wanted "${wanted}")`);
      step = advance(chapter, node, step.state, chosen.option.id, step.scene);
    } else {
      step = advance(chapter, node, step.state, undefined, step.scene);
    }
  }

  return { state: step.state, visited };
}

describe('shipped chapters are playable', () => {
  it('plays all four chapters end to end taking the first option every time', () => {
    let state = createInitialState();
    for (const id of ['ch1', 'ch2', 'ch3', 'ch4'] as const) {
      const result = play(id, state);
      state = { ...result.state, chaptersDone: [...result.state.chaptersDone, id] };
      expect(result.visited.length).toBeGreaterThan(5);
    }
    // Every chapter finished, so the whole story is completable in one sitting.
    expect(state.chaptersDone).toEqual(['ch1', 'ch2', 'ch3', 'ch4']);
  });

  it('collects a substantial diary on a single playthrough', () => {
    let state = createInitialState();
    for (const id of ['ch1', 'ch2', 'ch3', 'ch4'] as const) {
      const result = play(id, state);
      state = { ...result.state, chaptersDone: [...result.state.chaptersDone, id] };
    }
    expect(state.diary.length).toBeGreaterThanOrEqual(20);
  });

  it('hits 00:13 during chapter two', () => {
    const afterCh1 = play('ch1', createInitialState());
    const ch2 = play('ch2', done(afterCh1.state, 'ch1'));
    // The anomaly node sets the clock to 13 and the player sees it on screen.
    expect(ch2.visited).toContain('c2_anomaly');
  });
});

describe('relationship-gated branches are genuinely reachable', () => {
  /** Plays chapter one taking Ellis's hand, which is the high-trust route. */
  function warmEllis(): GameState {
    const result = play('ch1', createInitialState(), { c1_hand_choice: 'take' });
    return done(result.state, 'ch1');
  }

  /** Plays chapter one refusing him, which is the low-trust route. */
  function coldEllis(): GameState {
    const result = play('ch1', createInitialState(), { c1_hand_choice: 'refuse' });
    return done(result.state, 'ch1');
  }

  it('reaches the Ellis-inside route in chapter three on high trust', () => {
    const after1 = warmEllis();
    const after2 = play('ch2', after1, { c2_reaction_choice: 'ellis' });
    const state2 = done(after2.state, 'ch1', 'ch2');
    expect(state2.trust.ellis).toBeGreaterThanOrEqual(ELLIS_INSIDE_TRUST);

    const ch3 = play('ch3', state2, { c3_ruth_choice: 'ellis' });
    expect(ch3.visited).toContain('c3_with_ellis');
    expect(ch3.visited).not.toContain('c3_without_ellis');
    expect(ch3.state.diary).toContain('d_ellis_secret');
  });

  it('reaches the Ellis-outside route in chapter three on low trust', () => {
    const after1 = coldEllis();
    const after2 = play('ch2', after1, { c2_clock_q: 'say_nothing', c2_reaction_choice: 'margo' });
    const state2 = done(after2.state, 'ch1', 'ch2');
    expect(state2.trust.ellis).toBeLessThan(ELLIS_INSIDE_TRUST);

    const ch3 = play('ch3', state2, { c3_ruth_choice: 'careful' });
    expect(ch3.visited).toContain('c3_without_ellis');
    expect(ch3.visited).not.toContain('c3_with_ellis');
    expect(ch3.state.diary).not.toContain('d_ellis_secret');
  });

  it("reaches Margo's confession in chapter four on high warmth", () => {
    const after1 = play('ch1', createInitialState(), { c1_hand_choice: 'take' });
    const after2 = play(
      'ch2',
      done(after1.state, 'ch1'),
      { c2_seat_choice: 'counter', c2_truth_choice: 'truth' },
    );
    const state2 = done(after2.state, 'ch1', 'ch2');
    expect(state2.warmth.margo).toBeGreaterThanOrEqual(MARGO_CONFESSION_WARMTH);

    const after3 = play('ch3', state2);
    const ch4 = play('ch4', done(after3.state, 'ch1', 'ch2', 'ch3'));
    expect(ch4.visited).toContain('c4_margo_confesses');
    expect(ch4.state.diary).toContain('d_margo_confession');
  });

  it('closes the confession off after lying to Margo', () => {
    const after1 = play('ch1', createInitialState(), { c1_hand_choice: 'refuse' });
    const after2 = play(
      'ch2',
      done(after1.state, 'ch1'),
      { c2_seat_choice: 'window', c2_truth_choice: 'lie' },
    );
    const state2 = done(after2.state, 'ch1', 'ch2');
    expect(state2.warmth.margo).toBeLessThan(MARGO_CONFESSION_WARMTH);

    const after3 = play('ch3', state2);
    const ch4 = play('ch4', done(after3.state, 'ch1', 'ch2', 'ch3'));
    expect(ch4.visited).toContain('c4_margo_silent');
    expect(ch4.state.diary).not.toContain('d_margo_confession');
  });
});

describe('content-gated scenes are genuinely reachable', () => {
  it('opens the theater route only for a player who kept the ticket', () => {
    const withTicket = play('ch1', createInitialState(), { c1_first_choice: 'pockets' });
    expect(withTicket.state.flags.has_ticket).toBe(true);

    const s2 = play('ch2', done(withTicket.state, 'ch1'));
    const s3 = play('ch3', done(s2.state, 'ch1', 'ch2'));
    const ch4 = play('ch4', done(s3.state, 'ch1', 'ch2', 'ch3'));

    expect(ch4.visited).toContain('c4_theater_open');
    expect(ch4.state.diary).toContain('d_theater');
  });

  it('routes a player who never checked their pockets to the cafe instead', () => {
    const noTicket = play('ch1', createInitialState(), { c1_first_choice: 'remember' });
    expect(noTicket.state.flags.has_ticket).toBeUndefined();

    const s2 = play('ch2', done(noTicket.state, 'ch1'));
    const s3 = play('ch3', done(s2.state, 'ch1', 'ch2'));
    const ch4 = play('ch4', done(s3.state, 'ch1', 'ch2', 'ch3'));

    expect(ch4.visited).toContain('c4_cafe_open');
    expect(ch4.visited).not.toContain('c4_theater_open');
  });

  it('locks the "show him the ticket" option without the ticket', () => {
    const chapter = getChapter('ch1');
    const node = chapter.nodes.c1_ask as ChoiceNode;
    const without = resolveOptions(node, createInitialState());
    expect(without.find((o) => o.option.id === 'ticket')?.available).toBe(false);

    const withTicket = resolveOptions(node, {
      ...createInitialState(),
      flags: { has_ticket: true },
    });
    expect(withTicket.find((o) => o.option.id === 'ticket')?.available).toBe(true);
  });
});

describe('chapter availability', () => {
  it('gates chapters behind the previous one', () => {
    const fresh = createInitialState();
    expect(isChapterAvailable(getChapter('ch1'), fresh)).toBe(true);
    expect(isChapterAvailable(getChapter('ch2'), fresh)).toBe(false);

    const afterCh1 = done(fresh, 'ch1');
    expect(isChapterAvailable(getChapter('ch2'), afterCh1)).toBe(true);
    expect(isChapterAvailable(getChapter('ch3'), afterCh1)).toBe(false);
  });
});

describe('the anomaly minute', () => {
  it('is 00:13 and nothing else', () => {
    expect(isAnomalyMinute(13)).toBe(true);
    expect(isAnomalyMinute(12)).toBe(false);
    expect(isAnomalyMinute(14)).toBe(false);
    // 01:13 is not the anomaly — the hook is one specific reading, not a repeating minute.
    expect(isAnomalyMinute(73)).toBe(false);
  });
});
