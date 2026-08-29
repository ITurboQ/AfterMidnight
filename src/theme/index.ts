/**
 * The single source of colour, spacing, type and motion.
 *
 * Every hex value in the app lives here — `npm run audit:motion` fails the build if a literal
 * colour appears anywhere under `src/` outside this folder. That rule is what keeps a night-time
 * game from slowly acquiring a stray `#fff` that glows like a hole in the screen.
 */

/**
 * Wet asphalt at midnight: near-black bases, a cold navy midtone, and exactly two accents —
 * plum for the city/anomaly, amber for lit windows and the 00:13 clock. Two accents is a
 * deliberate ceiling; a third would stop either from meaning anything.
 */
export const palette = {
  /** Base black. The colour behind everything, including the splash screen. */
  ink: '#07080E',
  /** Deep navy — the default screen background. */
  night: '#0D1120',
  /** Panel surface, one step up from the background. */
  slate: '#151B2C',
  /** Raised panel and border colour. */
  fog: '#232C42',
  /** Muted divider / disabled stroke. */
  haze: '#3A465F',

  /** Accent: the city, the anomaly, the unexplained. */
  plum: '#7C6394',
  /** Accent highlight — selected state, active choice. */
  plumBright: '#A98CC9',
  /** Plum at low alpha for glows laid over backdrops. */
  plumGlow: 'rgba(124, 99, 148, 0.28)',

  /** Accent: lantern glow, lit windows, the clock. */
  amber: '#E0A44F',
  /** Amber for text, lifted for contrast on dark panels. */
  amberSoft: '#F0C889',
  /** Amber at low alpha for window and streetlight bloom. */
  amberGlow: 'rgba(224, 164, 79, 0.22)',

  /** Primary text. Never pure white — pure white vibrates against #07080E. */
  text: '#E9E7F1',
  /** Secondary text, labels, timestamps. */
  textMuted: '#98A0B8',
  /** Tertiary text, hints, locked-choice explanations. */
  textFaint: '#6B7490',

  /** Rain streaks and glass. */
  rain: 'rgba(190, 205, 235, 0.30)',
  /** Fog bank fill. */
  mist: 'rgba(150, 165, 200, 0.10)',
  /** Vignette edge. */
  vignette: 'rgba(3, 4, 8, 0.85)',
  /** Scrim behind text over a backdrop, so prose stays readable on any scene. */
  scrim: 'rgba(7, 8, 14, 0.78)',

  /** A destructive action (reset save). Muted so it never shouts on a dark panel. */
  danger: '#C4685E',
  /** Success / completed chapter. */
  moss: '#6E9A7C',
} as const;

/** 4pt grid. Every margin and pad in the app is one of these. */
export const spacing = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 24,
  xxl: 32,
  xxxl: 48,
} as const;

export const radius = {
  sm: 8,
  md: 12,
  lg: 18,
  xl: 26,
  pill: 999,
} as const;

/**
 * Type scale. `serif` carries the prose — a novel should not read in the same face as its
 * buttons — while the interface stays on the system sans.
 */
export const type = {
  display: { size: 34, leading: 40, weight: '700' as const, spacing: 1.5 },
  title: { size: 24, leading: 30, weight: '700' as const, spacing: 0.4 },
  heading: { size: 18, leading: 24, weight: '600' as const, spacing: 0.2 },
  body: { size: 16, leading: 26, weight: '400' as const, spacing: 0 },
  /** Story prose: longer leading, because it is read in paragraphs, not glanced at. */
  prose: { size: 17, leading: 30, weight: '400' as const, spacing: 0.1 },
  label: { size: 13, leading: 18, weight: '600' as const, spacing: 0.8 },
  caption: { size: 12, leading: 16, weight: '500' as const, spacing: 0.3 },
} as const;

/**
 * Motion.
 *
 * The brief rules out bouncy and springy motion, so there are no spring constants here and no
 * way to reach for one: durations and eased curves only. Anything that reads as "physical" in
 * this app is a cross-dissolve or a slow drift, never an overshoot.
 */
export const motion = {
  /** Button press feedback. Fast enough to feel like a response, not an animation. */
  instant: 110,
  /** Panel and list entrance. */
  quick: 220,
  /** Standard screen transition. */
  normal: 340,
  /** Cross-dissolve between two backdrops. */
  scene: 620,
  /** The cold open's slow focus-in, and the chapter loader. */
  cinematic: 1400,
  /** Background parallax drift, one full pass. */
  drift: 18000,
} as const;

/** Opacity steps used for layered art, so haze reads consistently across locations. */
export const layer = {
  far: 0.35,
  mid: 0.6,
  near: 0.85,
  full: 1,
} as const;

export const theme = { palette, spacing, radius, type, motion, layer } as const;

export type Theme = typeof theme;
export type PaletteColor = keyof typeof palette;
