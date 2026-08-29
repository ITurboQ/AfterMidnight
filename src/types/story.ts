/**
 * The story data model.
 *
 * Chapters are *data*, not code: a chapter is a bag of nodes, and the engine in `src/domain`
 * walks it. That split is what lets the content tests assert things like "every goto target
 * exists" and "chapter 3 is completable from a cold save" without rendering anything.
 *
 * Nothing in this file imports React or any native module — it is shared by the engine, the
 * content, the repositories and the screens alike.
 */

/** The three NPCs whose opinion of the player is tracked. */
export type NpcId = 'ellis' | 'margo' | 'ruth';

/** Anyone who can hold the floor in a dialogue node. */
export type SpeakerId = NpcId | 'player' | 'narrator' | 'city';

export type ChapterId = 'ch1' | 'ch2' | 'ch3' | 'ch4';

export type LocationId =
  | 'nightStreet'
  | 'centralSquare'
  | 'cafe'
  | 'library'
  | 'subway'
  | 'park'
  | 'theater'
  | 'apartment'
  | 'alley'
  | 'houseThirteen';

/** How a location is redressed. The same set of shapes carries every scene it appears in. */
export type Weather = 'clear' | 'rain' | 'downpour' | 'fog' | 'snow';
export type Light = 'dark' | 'lamplit' | 'neon' | 'dawn' | 'anomaly';

/** Portrait expression. Drives the SVG face, not a separate image per mood. */
export type Mood = 'neutral' | 'wary' | 'warm' | 'sad' | 'afraid' | 'knowing';

/** A scene is a location plus its dressing — never a new set of art. */
export interface SceneRef {
  location: LocationId;
  weather?: Weather;
  light?: Light;
  /** Optional prop toggled on top of the base set, e.g. `'openDoor'`, `'litWindow'`. */
  detail?: string;
}

/* ------------------------------------------------------------------ *
 * Conditions
 * ------------------------------------------------------------------ */

/**
 * A predicate over game state. Conditions gate choice options, `jump` branches, and chapter
 * availability. They are a closed union so the engine's `evaluate` is exhaustive and the
 * compiler catches a new condition kind that nobody taught the engine to read.
 */
export type Condition =
  | { kind: 'flag'; flag: string; value?: boolean }
  | { kind: 'trust'; npc: NpcId; min?: number; max?: number }
  | { kind: 'warmth'; npc: NpcId; min?: number; max?: number }
  | { kind: 'diary'; entry: string }
  | { kind: 'met'; npc: NpcId }
  | { kind: 'chapterDone'; chapter: ChapterId }
  /** True when the in-fiction clock reads exactly this minute-of-day. */
  | { kind: 'clockAt'; minute: number }
  | { kind: 'all'; of: Condition[] }
  | { kind: 'any'; of: Condition[] }
  | { kind: 'not'; of: Condition };

/* ------------------------------------------------------------------ *
 * Effects
 * ------------------------------------------------------------------ */

/**
 * A mutation of game state. Every effect is persisted the moment it is applied, which is why
 * `Continue` can resume mid-chapter rather than at the chapter's first node.
 */
export type Effect =
  | { kind: 'flag'; flag: string; value: boolean }
  | { kind: 'trust'; npc: NpcId; delta: number }
  | { kind: 'warmth'; npc: NpcId; delta: number }
  | { kind: 'diary'; entry: string }
  | { kind: 'meet'; npc: NpcId }
  | { kind: 'location'; location: LocationId }
  /** Move the clock. `advance` adds minutes; `set` forces a reading — that is the anomaly. */
  | { kind: 'clock'; advance?: number; set?: number };

/* ------------------------------------------------------------------ *
 * Nodes
 * ------------------------------------------------------------------ */

export interface ChoiceOption {
  id: string;
  label: string;
  /** When present and false, the option is either hidden or shown locked with `lockedHint`. */
  condition?: Condition;
  /** Locked options are shown greyed with a hint by default; hidden ones vanish entirely. */
  hidden?: boolean;
  /** Shown in place of the option when its condition fails and `hidden` is not set. */
  lockedHint?: string;
  effects?: Effect[];
  next: string;
}

interface NodeBase {
  id: string;
  /** Redresses the backdrop from this node onward until another node changes it. */
  scene?: SceneRef;
  /** Applied once, when the node is entered. */
  effects?: Effect[];
}

/** Prose. No speaker, no portrait — the camera, not a character. */
export interface NarrationNode extends NodeBase {
  type: 'narration';
  text: string;
  next: string;
}

/** A character speaking, with a portrait and a mood. */
export interface DialogueNode extends NodeBase {
  type: 'dialogue';
  speaker: SpeakerId;
  mood?: Mood;
  text: string;
  next: string;
}

/** A decision point: 2-4 options, some gated. */
export interface ChoiceNode extends NodeBase {
  type: 'choice';
  /** Optional framing line shown above the options. */
  prompt?: string;
  options: ChoiceOption[];
}

/** A branch the engine resolves from state, with no player input. */
export interface JumpNode extends NodeBase {
  type: 'jump';
  branches: { condition: Condition; next: string }[];
  fallback: string;
}

/** Chapter completion. */
export interface EndNode extends NodeBase {
  type: 'end';
  /** Closing line shown before returning to the menu. */
  text: string;
}

export type StoryNode = NarrationNode | DialogueNode | ChoiceNode | JumpNode | EndNode;

/* ------------------------------------------------------------------ *
 * Chapters
 * ------------------------------------------------------------------ */

export interface Chapter {
  id: ChapterId;
  /** Display index, 1-based. */
  index: number;
  title: string;
  /** One line shown on the chapter-select card. */
  subtitle: string;
  /** Chapter is selectable only when this holds. `undefined` means always available. */
  requires?: Condition;
  /** Where the chapter starts. */
  entry: string;
  nodes: Record<string, StoryNode>;
}

/* ------------------------------------------------------------------ *
 * Diary
 * ------------------------------------------------------------------ */

export type DiaryType = 'memory' | 'item' | 'person' | 'place' | 'phrase' | 'decision';

/**
 * A diary entry definition. The player *collects* these; the definition is static content and
 * the collection is save state. Filtering on the diary screen reads these fields directly.
 */
export interface DiaryEntryDef {
  id: string;
  type: DiaryType;
  title: string;
  body: string;
  chapter: ChapterId;
  /** Which NPC this concerns, if any. Drives the "by character" filter. */
  npc?: NpcId;
  /** Where it was found. Drives the "by place" grouping. */
  location?: LocationId;
}

/* ------------------------------------------------------------------ *
 * Characters
 * ------------------------------------------------------------------ */

export interface NpcDef {
  id: NpcId;
  name: string;
  /** Shown before the player has learned anything, on the Characters screen. */
  role: string;
  /** Long-form description, revealed progressively as diary entries land. */
  bio: string;
  /** Accent colour for the portrait and the relationship meter. */
  accent: 'plum' | 'amber';
}

export interface LocationDef {
  id: LocationId;
  name: string;
  /** One line for the diary's "places" entries and the chapter-select subtitle. */
  blurb: string;
}
