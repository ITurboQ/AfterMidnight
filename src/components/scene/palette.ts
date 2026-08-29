/**
 * Scene tinting.
 *
 * Ten locations times five weathers times five lighting states is 250 combinations, and the brief
 * is explicit that the same set gets redressed rather than redrawn. So the art is drawn once per
 * location in neutral tones, and *this* file decides what colour the night is — sky, silhouette,
 * window glow, ground reflection.
 *
 * That is the whole redressing mechanism: `light` is a colour grade, `weather` is an overlay.
 */

import { palette } from '../../theme';
import type { Light, Weather } from '../../types/story';

export interface ScenePalette {
  /** Top and bottom of the sky gradient. */
  skyTop: string;
  skyBottom: string;
  /** Distant buildings — lowest contrast, reads as depth. */
  far: string;
  /** Mid-ground buildings, the main silhouette mass. */
  mid: string;
  /** Foreground elements and the ground plane. */
  near: string;
  /** Lit windows and lamps. */
  glow: string;
  /** Wash laid over the whole scene. Carries the anomaly's bruise colour. */
  wash: string;
  /** Opacity of the wash, 0 for none. */
  washOpacity: number;
  /** Reflection colour on wet ground. */
  reflection: string;
  /** How many windows in the mid buildings are lit, 0..1. */
  windowDensity: number;
}

/**
 * The five lighting states.
 *
 * `anomaly` is the one that matters: it is what the player sees at 00:13, and it is deliberately
 * the only grade where the glow goes cold. Everything else in this game is warm light against
 * cold dark; at 00:13 that relationship inverts, which is unsettling before the player has
 * consciously noticed why.
 */
const LIGHT: Record<Light, ScenePalette> = {
  dark: {
    skyTop: '#05060B',
    skyBottom: '#0B0F1B',
    far: '#0F1422',
    mid: '#141A2B',
    near: '#0A0D16',
    glow: palette.amber,
    wash: palette.night,
    washOpacity: 0,
    reflection: 'rgba(224, 164, 79, 0.10)',
    windowDensity: 0.08,
  },
  lamplit: {
    skyTop: '#07080E',
    skyBottom: '#141A2E',
    far: '#151C30',
    mid: '#1D2540',
    near: '#0D1120',
    glow: palette.amber,
    wash: palette.amber,
    washOpacity: 0.05,
    reflection: 'rgba(224, 164, 79, 0.20)',
    windowDensity: 0.22,
  },
  neon: {
    skyTop: '#08070F',
    skyBottom: '#171331',
    far: '#1A1636',
    mid: '#241D48',
    near: '#0E0B1B',
    glow: palette.plumBright,
    wash: palette.plum,
    washOpacity: 0.14,
    reflection: 'rgba(169, 140, 201, 0.26)',
    windowDensity: 0.34,
  },
  dawn: {
    skyTop: '#0E1424',
    skyBottom: '#2A3048',
    far: '#232B42',
    mid: '#2C3550',
    near: '#141A2A',
    glow: palette.amberSoft,
    wash: palette.amberSoft,
    washOpacity: 0.07,
    reflection: 'rgba(240, 200, 137, 0.16)',
    windowDensity: 0.10,
  },
  anomaly: {
    skyTop: '#0A0713',
    skyBottom: '#221636',
    far: '#241839',
    mid: '#2F1F49',
    near: '#100A1C',
    // Cold glow: at 00:13 the warm city light goes violet, and nothing else in the game does this.
    glow: palette.plumBright,
    wash: palette.plum,
    washOpacity: 0.26,
    reflection: 'rgba(169, 140, 201, 0.32)',
    windowDensity: 0.5,
  },
};

export function scenePalette(light: Light = 'lamplit'): ScenePalette {
  return LIGHT[light] ?? LIGHT.lamplit;
}

export interface WeatherSpec {
  /** Number of rain streaks per layer. 0 disables the rain layer entirely. */
  drops: number;
  /** Streak length in viewBox units. */
  streak: number;
  rainOpacity: number;
  /** Fog bank opacity, 0 for none. */
  fog: number;
  /** Slow-drifting snow, used nowhere in chapters 1-4 but supported by the type. */
  snow: number;
}

const WEATHER: Record<Weather, WeatherSpec> = {
  clear: { drops: 0, streak: 0, rainOpacity: 0, fog: 0, snow: 0 },
  rain: { drops: 34, streak: 26, rainOpacity: 0.5, fog: 0.05, snow: 0 },
  downpour: { drops: 60, streak: 42, rainOpacity: 0.75, fog: 0.03, snow: 0 },
  fog: { drops: 0, streak: 0, rainOpacity: 0, fog: 0.42, snow: 0 },
  snow: { drops: 0, streak: 0, rainOpacity: 0, fog: 0.12, snow: 40 },
};

export function weatherSpec(weather: Weather = 'clear'): WeatherSpec {
  return WEATHER[weather] ?? WEATHER.clear;
}

/**
 * Deterministic pseudo-random in [0, 1).
 *
 * Window positions, rain streaks and star placement all need to look scattered but must be
 * identical on every render — a new `Math.random()` each frame would make the whole city flicker.
 * Seeding by index gives a stable scatter that survives re-renders and screen rotations.
 */
export function scatter(seed: number): number {
  const x = Math.sin(seed * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
}
