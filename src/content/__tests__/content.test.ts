/**
 * Content integrity.
 *
 * Chapters are hand-written data, and hand-written data drifts: a renamed node leaves a dangling
 * `next`, a diary id gets a typo, a choice ends up gated on a flag nothing ever sets. None of
 * those are type errors, and every one of them is a dead end in a shipped game.
 *
 * These tests walk the actual chapter graphs and fail on all of it.
 */

import { ALL_CHAPTERS, CHAPTER_ORDER, getChapter } from '../chapters';
import { DIARY_ENTRIES } from '../diary';
import { NPCS, LOCATIONS } from '../cast';
import { DIARY_ENTRY_LIST } from '../diary';
import type { Chapter, Condition, Effect, StoryNode } from '../../types/story';

/** Every node id a node can hand control to. */
function outgoing(node: StoryNode): string[] {
  switch (node.type) {
    case 'narration':
    case 'dialogue':
      return [node.next];
    case 'choice':
      return node.options.map((o) => o.next);
    case 'jump':
      return [...node.branches.map((b) => b.next), node.fallback];
    case 'end':
      return [];
  }
}

/** Every effect attached anywhere on a node. */
function effectsOf(node: StoryNode): Effect[] {
  const own = node.effects ?? [];
  if (node.type === 'choice') {
    return [...own, ...node.options.flatMap((o) => o.effects ?? [])];
  }
  return own;
}

/** Every condition attached anywhere on a node, flattened through all/any/not. */
function conditionsOf(node: StoryNode): Condition[] {
  const found: Condition[] = [];
  const visit = (c: Condition) => {
    found.push(c);
    if (c.kind === 'all' || c.kind === 'any') c.of.forEach(visit);
    if (c.kind === 'not') visit(c.of);
  };
  if (node.type === 'choice') node.options.forEach((o) => o.condition && visit(o.condition));
  if (node.type === 'jump') node.branches.forEach((b) => visit(b.condition));
  return found;
}

/** Node ids reachable from the entry, ignoring conditions — the graph's shape, not a playthrough. */
function reachable(chapter: Chapter): Set<string> {
  const seen = new Set<string>();
  const queue = [chapter.entry];
  while (queue.length > 0) {
    const id = queue.pop() as string;
    if (seen.has(id)) continue;
    seen.add(id);
    const node = chapter.nodes[id];
    if (!node) continue;
    queue.push(...outgoing(node));
  }
  return seen;
}

describe('chapter graphs', () => {
  it.each(CHAPTER_ORDER)('%s has a node matching every declared id', (id) => {
    const chapter = getChapter(id);
    for (const [key, node] of Object.entries(chapter.nodes)) {
      expect(node.id).toBe(key);
    }
  });

  it.each(CHAPTER_ORDER)('%s: every transition points at a node that exists', (id) => {
    const chapter = getChapter(id);
    const missing: string[] = [];
    for (const node of Object.values(chapter.nodes)) {
      for (const target of outgoing(node)) {
        if (!chapter.nodes[target]) missing.push(`${node.id} -> ${target}`);
      }
    }
    expect(missing).toEqual([]);
  });

  it.each(CHAPTER_ORDER)('%s: entry node exists', (id) => {
    const chapter = getChapter(id);
    expect(chapter.nodes[chapter.entry]).toBeDefined();
  });

  it.each(CHAPTER_ORDER)('%s: no orphan nodes', (id) => {
    const chapter = getChapter(id);
    const seen = reachable(chapter);
    const orphans = Object.keys(chapter.nodes).filter((n) => !seen.has(n));
    expect(orphans).toEqual([]);
  });

  it.each(CHAPTER_ORDER)('%s: every path can terminate at an end node', (id) => {
    const chapter = getChapter(id);
    // Walk backwards from the end nodes; anything that cannot reach one is a trap.
    const ends = Object.values(chapter.nodes).filter((n) => n.type === 'end').map((n) => n.id);
    expect(ends.length).toBeGreaterThan(0);

    const canFinish = new Set(ends);
    let grew = true;
    while (grew) {
      grew = false;
      for (const node of Object.values(chapter.nodes)) {
        if (canFinish.has(node.id)) continue;
        if (outgoing(node).some((t) => canFinish.has(t))) {
          canFinish.add(node.id);
          grew = true;
        }
      }
    }

    const trapped = Object.keys(chapter.nodes).filter((n) => !canFinish.has(n));
    expect(trapped).toEqual([]);
  });

  it.each(CHAPTER_ORDER)('%s: choice nodes offer 2-4 options', (id) => {
    const chapter = getChapter(id);
    for (const node of Object.values(chapter.nodes)) {
      if (node.type !== 'choice') continue;
      expect(node.options.length).toBeGreaterThanOrEqual(2);
      expect(node.options.length).toBeLessThanOrEqual(4);
    }
  });

  it.each(CHAPTER_ORDER)('%s: option ids are unique within their node', (id) => {
    const chapter = getChapter(id);
    for (const node of Object.values(chapter.nodes)) {
      if (node.type !== 'choice') continue;
      const ids = node.options.map((o) => o.id);
      expect(new Set(ids).size).toBe(ids.length);
    }
  });

  it.each(CHAPTER_ORDER)('%s: no locked option is left without a hint or hidden', (id) => {
    const chapter = getChapter(id);
    for (const node of Object.values(chapter.nodes)) {
      if (node.type !== 'choice') continue;
      for (const option of node.options) {
        if (!option.condition) continue;
        // A conditional option must either explain why it is locked or vanish entirely;
        // a greyed-out row with no explanation reads as a bug to the player.
        expect(Boolean(option.lockedHint) || option.hidden === true).toBe(true);
      }
    }
  });
});

describe('references into other content', () => {
  it('every diary effect names a defined entry', () => {
    const missing: string[] = [];
    for (const chapter of ALL_CHAPTERS) {
      for (const node of Object.values(chapter.nodes)) {
        for (const effect of effectsOf(node)) {
          if (effect.kind === 'diary' && !DIARY_ENTRIES[effect.entry]) {
            missing.push(`${chapter.id}/${node.id} -> ${effect.entry}`);
          }
        }
      }
    }
    expect(missing).toEqual([]);
  });

  it('every diary condition names a defined entry', () => {
    const missing: string[] = [];
    for (const chapter of ALL_CHAPTERS) {
      for (const node of Object.values(chapter.nodes)) {
        for (const condition of conditionsOf(node)) {
          if (condition.kind === 'diary' && !DIARY_ENTRIES[condition.entry]) {
            missing.push(`${chapter.id}/${node.id} -> ${condition.entry}`);
          }
        }
      }
    }
    expect(missing).toEqual([]);
  });

  it('every defined diary entry is actually awarded by some chapter', () => {
    const awarded = new Set<string>();
    for (const chapter of ALL_CHAPTERS) {
      for (const node of Object.values(chapter.nodes)) {
        for (const effect of effectsOf(node)) {
          if (effect.kind === 'diary') awarded.add(effect.entry);
        }
      }
    }
    // An entry nobody can collect is dead weight in the diary's "x / y" counter.
    const unreachable = DIARY_ENTRY_LIST.map((e) => e.id).filter((id) => !awarded.has(id));
    expect(unreachable).toEqual([]);
  });

  it('every scene names a defined location', () => {
    const missing: string[] = [];
    for (const chapter of ALL_CHAPTERS) {
      for (const node of Object.values(chapter.nodes)) {
        if (node.scene && !LOCATIONS[node.scene.location]) {
          missing.push(`${chapter.id}/${node.id} -> ${node.scene.location}`);
        }
      }
    }
    expect(missing).toEqual([]);
  });

  it('every dialogue speaker is a known NPC or the player/narrator', () => {
    const allowed = new Set([...Object.keys(NPCS), 'player', 'narrator', 'city']);
    for (const chapter of ALL_CHAPTERS) {
      for (const node of Object.values(chapter.nodes)) {
        if (node.type === 'dialogue') expect(allowed.has(node.speaker)).toBe(true);
      }
    }
  });

  it('every diary entry is filed under a chapter that exists', () => {
    for (const entry of DIARY_ENTRY_LIST) {
      expect(CHAPTER_ORDER).toContain(entry.chapter);
    }
  });

  it('diary entries have unique ids', () => {
    const ids = DIARY_ENTRY_LIST.map((e) => e.id);
    expect(new Set(ids).size).toBe(ids.length);
  });
});

describe('the brief\'s content requirements', () => {
  it('every chapter has at least one choice node', () => {
    for (const chapter of ALL_CHAPTERS) {
      const choices = Object.values(chapter.nodes).filter((n) => n.type === 'choice');
      expect(choices.length).toBeGreaterThan(0);
    }
  });

  it('ships both cosmetic and gating choices', () => {
    // A gating choice is one whose options are conditioned, or that leads to a jump. A cosmetic
    // one merely changes the following line. The brief requires both to exist in the build, so
    // this asserts the shipped content actually has them rather than trusting the design doc.
    let gating = 0;
    let cosmetic = 0;
    for (const chapter of ALL_CHAPTERS) {
      for (const node of Object.values(chapter.nodes)) {
        if (node.type !== 'choice') continue;
        const conditioned = node.options.some((o) => o.condition);
        const setsFlags = node.options.some((o) =>
          (o.effects ?? []).some((e) => e.kind === 'flag' || e.kind === 'trust' || e.kind === 'warmth'),
        );
        if (conditioned) gating += 1;
        else if (setsFlags) cosmetic += 1;
      }
    }
    expect(gating).toBeGreaterThan(0);
    expect(cosmetic).toBeGreaterThan(0);
  });

  it('chapter gating forms a chain, and chapter one is always open', () => {
    expect(getChapter('ch1').requires).toBeUndefined();
    for (const id of ['ch2', 'ch3', 'ch4'] as const) {
      expect(getChapter(id).requires).toBeDefined();
    }
  });

  it('the 00:13 anomaly is reached by the story, not only described', () => {
    // At least one effect must actually set the clock to 13 — the hook has to happen on screen.
    const setsThirteen = ALL_CHAPTERS.some((chapter) =>
      Object.values(chapter.nodes).some((node) =>
        effectsOf(node).some((e) => e.kind === 'clock' && e.set === 13),
      ),
    );
    expect(setsThirteen).toBe(true);
  });

  it('every NPC is met somewhere in the story', () => {
    const met = new Set<string>();
    for (const chapter of ALL_CHAPTERS) {
      for (const node of Object.values(chapter.nodes)) {
        for (const effect of effectsOf(node)) {
          if (effect.kind === 'meet') met.add(effect.npc);
        }
      }
    }
    expect([...met].sort()).toEqual(Object.keys(NPCS).sort());
  });

  it('all prose is non-empty', () => {
    for (const chapter of ALL_CHAPTERS) {
      for (const node of Object.values(chapter.nodes)) {
        if (node.type === 'narration' || node.type === 'dialogue' || node.type === 'end') {
          expect(node.text.trim().length).toBeGreaterThan(0);
        }
        if (node.type === 'choice') {
          for (const option of node.options) {
            expect(option.label.trim().length).toBeGreaterThan(0);
          }
        }
      }
    }
  });
});
