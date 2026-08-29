/**
 * Portraits, drawn from data.
 *
 * The player's face is a function of the `Appearance` the character creator produced — skin, hair
 * shape, hair colour, eyes, outfit, accessory are all parameters, not assets. That is what makes
 * the brief's "must actually apply the choices for the rest of the game" true: there is no sprite
 * sheet to fall out of sync with, because there is no sprite sheet.
 *
 * NPCs use the same body with fixed appearances and a mood-driven face.
 */

import { useMemo } from 'react';
import Svg, { Circle, Ellipse, G, Path, Rect } from 'react-native-svg';

import { palette } from '../../theme';
import type { Appearance } from '../../types/game';
import type { Mood, NpcId } from '../../types/story';

const W = 200;
const H = 240;

/** Darkens a hex by a fraction, for hair shadow and outfit folds. */
function shade(hex: string, amount: number): string {
  const clean = hex.replace('#', '');
  const num = parseInt(clean.length === 3 ? clean.replace(/./g, '$&$&') : clean, 16);
  const r = Math.max(0, Math.round(((num >> 16) & 255) * (1 - amount)));
  const g = Math.max(0, Math.round(((num >> 8) & 255) * (1 - amount)));
  const b = Math.max(0, Math.round((num & 255) * (1 - amount)));
  return `#${((r << 16) | (g << 8) | b).toString(16).padStart(6, '0')}`;
}

/* ------------------------------------------------------------------ *
 * Hair
 * ------------------------------------------------------------------ */

/**
 * Hair in two pieces: what falls behind the head, and what sits on top of it.
 *
 * Splitting it this way is what lets long styles read as long — the back piece is drawn under the
 * face, the front over it, and the face never has to know which style is in use.
 */
function HairBack({ style, color }: { style: string; color: string }) {
  const dark = shade(color, 0.35);
  switch (style) {
    case 'long':
      return <Path d="M 58 82 q -10 76 4 116 l 76 0 q 14 -40 4 -116 Z" fill={dark} />;
    case 'wavy':
      return <Path d="M 60 84 q -12 58 2 88 q 38 12 76 0 q 14 -30 2 -88 Z" fill={dark} />;
    case 'curls':
      return (
        <G fill={dark}>
          <Circle cx={62} cy={116} r={20} />
          <Circle cx={138} cy={116} r={20} />
          <Circle cx={66} cy={146} r={17} />
          <Circle cx={134} cy={146} r={17} />
        </G>
      );
    case 'braids':
      return (
        <G fill={dark}>
          <Rect x={48} y={96} width={16} height={78} rx={8} />
          <Rect x={136} y={96} width={16} height={78} rx={8} />
        </G>
      );
    case 'bun':
      return <Circle cx={100} cy={58} r={22} fill={dark} />;
    default:
      return null;
  }
}

function HairFront({ style, color }: { style: string; color: string }) {
  const dark = shade(color, 0.18);
  switch (style) {
    case 'shaved':
      return <Path d="M 64 92 q 36 -26 72 0 q -4 -34 -36 -34 q -32 0 -36 34 Z" fill={color} opacity={0.5} />;
    case 'crop':
      return <Path d="M 62 92 q 4 -40 38 -40 q 34 0 38 40 q -12 -18 -38 -18 q -26 0 -38 18 Z" fill={color} />;
    case 'short':
      return <Path d="M 60 96 q 2 -46 40 -46 q 38 0 40 46 q -10 -24 -40 -24 q -30 0 -40 24 Z" fill={color} />;
    case 'bun':
      return (
        <G>
          <Path d="M 60 94 q 2 -44 40 -44 q 38 0 40 44 q -12 -22 -40 -22 q -28 0 -40 22 Z" fill={color} />
          <Circle cx={100} cy={58} r={20} fill={color} />
        </G>
      );
    case 'braids':
      return <Path d="M 60 96 q 2 -46 40 -46 q 38 0 40 46 q -12 -22 -40 -22 q -28 0 -40 22 Z" fill={color} />;
    case 'curls':
      return (
        <G fill={color}>
          <Circle cx={74} cy={70} r={19} />
          <Circle cx={100} cy={60} r={21} />
          <Circle cx={126} cy={70} r={19} />
          <Circle cx={62} cy={92} r={15} />
          <Circle cx={138} cy={92} r={15} />
        </G>
      );
    case 'long':
      return (
        <G>
          <Path d="M 58 100 q 0 -50 42 -50 q 42 0 42 50 q -10 -26 -42 -26 q -32 0 -42 26 Z" fill={color} />
          <Path d="M 58 100 q -4 40 2 62 l 12 0 q -8 -34 -2 -62 Z" fill={dark} />
          <Path d="M 142 100 q 4 40 -2 62 l -12 0 q 8 -34 2 -62 Z" fill={dark} />
        </G>
      );
    case 'wavy':
    default:
      return (
        <G>
          <Path d="M 58 98 q 2 -48 42 -48 q 40 0 42 48 q -10 -18 -22 -20 q -14 10 -30 2 q -18 4 -32 18 Z" fill={color} />
          <Path d="M 58 98 q -2 34 4 54 l 10 -2 q -8 -30 -4 -52 Z" fill={dark} />
          <Path d="M 142 98 q 2 34 -4 54 l -10 -2 q 8 -30 4 -52 Z" fill={dark} />
        </G>
      );
  }
}

/* ------------------------------------------------------------------ *
 * Face
 * ------------------------------------------------------------------ */

/**
 * Brow angle and eye openness per mood.
 *
 * Six moods over one face geometry. The brows carry almost all of it — a raised inner brow reads
 * as afraid and a lowered outer brow reads as wary, with the mouth doing very little. That is
 * cheaper than six drawn faces and it stays consistent across every character.
 */
const MOOD: Record<Mood, { browL: number; browR: number; browY: number; lid: number; mouth: string }> = {
  neutral: { browL: -4, browR: 4, browY: 0, lid: 0, mouth: 'M 90 152 q 10 3 20 0' },
  wary: { browL: -12, browR: 12, browY: 2, lid: 1.6, mouth: 'M 90 152 q 10 -2 20 0' },
  warm: { browL: -6, browR: 6, browY: -1, lid: 0.6, mouth: 'M 88 150 q 12 8 24 0' },
  sad: { browL: 10, browR: -10, browY: 2, lid: 1.2, mouth: 'M 90 154 q 10 -4 20 0' },
  afraid: { browL: 14, browR: -14, browY: -3, lid: -1.2, mouth: 'M 92 153 q 8 5 16 0' },
  knowing: { browL: -10, browR: 2, browY: -1, lid: 1.0, mouth: 'M 88 151 q 14 5 24 -2' },
};

function Face({
  skin,
  eyes,
  mood,
}: {
  skin: string;
  eyes: string;
  mood: Mood;
}) {
  const m = MOOD[mood] ?? MOOD.neutral;
  const shadow = shade(skin, 0.22);

  return (
    <G>
      {/* Neck and jaw. */}
      <Rect x={86} y={150} width={28} height={40} fill={shadow} />
      <Path d="M 62 96 q 0 62 38 76 q 38 -14 38 -76 q 0 -34 -38 -34 q -38 0 -38 34 Z" fill={skin} />
      {/* Ears. */}
      <Ellipse cx={60} cy={116} rx={7} ry={11} fill={skin} />
      <Ellipse cx={140} cy={116} rx={7} ry={11} fill={skin} />

      {/* Eyes: white, iris, pupil, and a lid that closes from the top per mood. */}
      {[80, 120].map((cx) => (
        <G key={cx}>
          <Ellipse cx={cx} cy={118} rx={11} ry={7} fill="#F2EFF6" />
          <Circle cx={cx} cy={118} r={5.2} fill={eyes} />
          <Circle cx={cx} cy={118} r={2.2} fill="#0A0A10" />
          <Circle cx={cx + 2} cy={116} r={1.4} fill="#FFFFFF" opacity={0.85} />
          <Rect x={cx - 12} y={107 + m.lid} width={24} height={5} fill={skin} />
        </G>
      ))}

      {/* Brows — the mood carriers. */}
      <Rect
        x={68}
        y={100 + m.browY}
        width={24}
        height={3.4}
        rx={1.7}
        fill={shade(skin, 0.55)}
        transform={`rotate(${m.browL} 80 102)`}
      />
      <Rect
        x={108}
        y={100 + m.browY}
        width={24}
        height={3.4}
        rx={1.7}
        fill={shade(skin, 0.55)}
        transform={`rotate(${m.browR} 120 102)`}
      />

      {/* Nose and mouth. */}
      <Path d="M 100 124 q -3 10 2 14" stroke={shadow} strokeWidth={2} fill="none" strokeLinecap="round" />
      <Path d={m.mouth} stroke={shade(skin, 0.45)} strokeWidth={2.6} fill="none" strokeLinecap="round" />
    </G>
  );
}

/* ------------------------------------------------------------------ *
 * Outfit and accessories
 * ------------------------------------------------------------------ */

const OUTFIT_COLOR: Record<string, string> = {
  coat: '#2C3348',
  jacket: '#241E24',
  hoodie: '#39405A',
  sweater: '#5E4A55',
  shirt: '#4A5670',
  raincoat: '#3E5A5E',
};

function Outfit({ outfit }: { outfit: string }) {
  const color = OUTFIT_COLOR[outfit] ?? OUTFIT_COLOR.coat;
  const dark = shade(color, 0.3);

  return (
    <G>
      {/* Shoulders and torso, cropped by the frame. */}
      <Path d="M 40 240 q 4 -52 60 -60 q 56 8 60 60 Z" fill={color} />
      {/* Collar, which is where the outfits actually differ. */}
      {outfit === 'coat' && (
        <G>
          <Path d="M 78 186 l 22 14 l -14 40 l -18 -34 Z" fill={dark} />
          <Path d="M 122 186 l -22 14 l 14 40 l 18 -34 Z" fill={dark} />
        </G>
      )}
      {outfit === 'hoodie' && (
        <Path d="M 72 190 q 28 26 56 0 q -6 22 -28 24 q -22 -2 -28 -24 Z" fill={dark} />
      )}
      {outfit === 'jacket' && (
        <G>
          <Path d="M 82 188 l 18 12 l -6 40 l -18 -38 Z" fill={dark} />
          <Path d="M 118 188 l -18 12 l 6 40 l 18 -38 Z" fill={dark} />
          <Rect x={97} y={200} width={6} height={40} fill={shade(color, 0.5)} />
        </G>
      )}
      {outfit === 'raincoat' && (
        <G>
          <Path d="M 74 192 q 26 20 52 0 l 0 12 q -26 18 -52 0 Z" fill={dark} />
          <Rect x={40} y={228} width={120} height={4} fill={dark} opacity={0.6} />
        </G>
      )}
      {outfit === 'sweater' && (
        <Path d="M 76 190 q 24 18 48 0 l 0 10 q -24 16 -48 0 Z" fill={dark} />
      )}
      {outfit === 'shirt' && (
        <G>
          <Path d="M 86 186 l 14 16 l 14 -16 l 8 6 l -22 24 l -22 -24 Z" fill={shade(color, 0.15)} />
        </G>
      )}
    </G>
  );
}

function Accessory({ accessory }: { accessory: string }) {
  switch (accessory) {
    case 'scarf':
      return (
        <G>
          <Path d="M 68 186 q 32 20 64 0 l 0 16 q -32 20 -64 0 Z" fill="#8C4A4A" />
          <Path d="M 118 200 l 14 34 l -16 4 l -10 -32 Z" fill={shade('#8C4A4A', 0.2)} />
        </G>
      );
    case 'glasses':
      return (
        <G stroke="#B9BFCF" strokeWidth={2.4} fill="none">
          <Circle cx={80} cy={118} r={14} />
          <Circle cx={120} cy={118} r={14} />
          <Path d="M 94 118 l 12 0" />
          <Path d="M 66 116 l -8 -3" />
          <Path d="M 134 116 l 8 -3" />
        </G>
      );
    case 'earrings':
      return (
        <G fill={palette.amber}>
          <Circle cx={59} cy={128} r={3.4} />
          <Circle cx={141} cy={128} r={3.4} />
        </G>
      );
    case 'pendant':
      return (
        <G>
          <Path d="M 84 190 q 16 22 32 0" stroke={palette.amber} strokeWidth={1.8} fill="none" />
          <Circle cx={100} cy={206} r={5} fill={palette.amber} />
          <Circle cx={100} cy={206} r={2} fill={palette.ink} opacity={0.4} />
        </G>
      );
    case 'beanie':
      return (
        <G>
          <Path d="M 58 96 q 0 -44 42 -44 q 42 0 42 44 Z" fill="#39405A" />
          <Rect x={56} y={90} width={88} height={12} rx={6} fill={shade('#39405A', 0.25)} />
        </G>
      );
    default:
      return null;
  }
}

/* ------------------------------------------------------------------ *
 * Public components
 * ------------------------------------------------------------------ */

export interface PortraitProps {
  appearance: Appearance;
  mood?: Mood;
  size?: number;
  /** Fades the portrait toward the background — used for a character who is not speaking. */
  dimmed?: boolean;
}

/** The player's portrait, drawn from the character creator's output. */
export function Portrait({ appearance, mood = 'neutral', size = 200, dimmed = false }: PortraitProps) {
  const height = (size / W) * H;
  return (
    <Svg width={size} height={height} viewBox={`0 0 ${W} ${H}`} opacity={dimmed ? 0.45 : 1}>
      <HairBack style={appearance.hairStyle} color={appearance.hairColor} />
      <Outfit outfit={appearance.outfit} />
      <Face skin={appearance.skinTone} eyes={appearance.eyeColor} mood={mood} />
      {appearance.accessory !== 'beanie' && (
        <HairFront style={appearance.hairStyle} color={appearance.hairColor} />
      )}
      <Accessory accessory={appearance.accessory} />
    </Svg>
  );
}

/**
 * Fixed appearances for the three NPCs.
 *
 * Written as `Appearance` objects so they go through exactly the same renderer as the player.
 * One portrait pipeline, not two.
 */
export const NPC_APPEARANCE: Record<NpcId, Appearance> = {
  ellis: {
    gender: 'man',
    skinTone: '#D29B72',
    hairStyle: 'short',
    hairColor: '#3B2A22',
    eyeColor: '#5A6270',
    outfit: 'coat',
    accessory: 'none',
  },
  margo: {
    gender: 'woman',
    skinTone: '#5E3722',
    hairStyle: 'curls',
    hairColor: '#1A1620',
    eyeColor: '#3A2A1E',
    outfit: 'sweater',
    accessory: 'earrings',
  },
  ruth: {
    gender: 'woman',
    skinTone: '#B2764E',
    hairStyle: 'bun',
    hairColor: '#1A1620',
    eyeColor: '#3F6B57',
    outfit: 'jacket',
    accessory: 'none',
  },
};

export function NpcPortrait({
  npc,
  mood = 'neutral',
  size = 200,
  dimmed = false,
}: {
  npc: NpcId;
  mood?: Mood;
  size?: number;
  dimmed?: boolean;
}) {
  const appearance = useMemo(() => NPC_APPEARANCE[npc], [npc]);
  return <Portrait appearance={appearance} mood={mood} size={size} dimmed={dimmed} />;
}
