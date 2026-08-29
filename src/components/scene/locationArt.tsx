/**
 * The ten sets.
 *
 * Every location is a function from a `ScenePalette` to SVG layers, so the same geometry serves
 * every lighting state and weather in the game. Nothing here picks its own colours — that is the
 * redressing contract, and it is why chapter 4's anomaly-lit cafe needs no new art at all.
 *
 * The drawings are deliberately simple: silhouettes, windows, a few signature props each. Flat
 * 2D layers per the brief, no gradients doing work that a shape should do.
 */

import React from 'react';
import { Circle, Ellipse, G, Path, Rect } from 'react-native-svg';

import type { LocationId } from '../../types/story';
import { scatter, type ScenePalette } from './palette';

/** The viewBox every location is drawn in. Wider than tall — this is a backdrop, not a portrait. */
export const SCENE_WIDTH = 400;
export const SCENE_HEIGHT = 300;
/** Where the ground plane sits, so reflections and figures line up across locations. */
export const HORIZON = 214;

interface ArtProps {
  p: ScenePalette;
  /** Optional prop toggled by the chapter, e.g. `'litWindow'`, `'openDoor'`. */
  detail?: string;
}

/* ------------------------------------------------------------------ *
 * Shared pieces
 * ------------------------------------------------------------------ */

/**
 * A run of buildings with scattered lit windows.
 *
 * `seed` shifts the scatter so two rows of buildings in the same scene do not share a skyline,
 * and `density` comes from the lighting state — an anomaly-lit street has half its windows on.
 */
function Buildings({
  p,
  y,
  color,
  seed,
  count = 7,
  minH = 40,
  maxH = 120,
  density,
  windowColor,
}: {
  p: ScenePalette;
  y: number;
  color: string;
  seed: number;
  count?: number;
  minH?: number;
  maxH?: number;
  density: number;
  windowColor?: string;
}) {
  const blocks = [];
  let x = -10;

  for (let i = 0; i < count; i += 1) {
    const w = 34 + scatter(seed + i) * 40;
    const h = minH + scatter(seed + i * 3.3) * (maxH - minH);
    const top = y - h;

    blocks.push(<Rect key={`b${i}`} x={x} y={top} width={w} height={h} fill={color} />);

    // Windows on a grid inside each block, lit according to the scene's density.
    const cols = Math.max(1, Math.floor(w / 13));
    const rows = Math.max(1, Math.floor(h / 16));
    for (let c = 0; c < cols; c += 1) {
      for (let r = 0; r < rows; r += 1) {
        const roll = scatter(seed + i * 17 + c * 3 + r * 7);
        if (roll > density) continue;
        blocks.push(
          <Rect
            key={`w${i}-${c}-${r}`}
            x={x + 5 + c * 13}
            y={top + 7 + r * 16}
            width={5}
            height={7}
            fill={windowColor ?? p.glow}
            opacity={0.55 + scatter(seed + i + c + r) * 0.45}
          />,
        );
      }
    }
    x += w + 3 + scatter(seed + i * 5) * 6;
    if (x > SCENE_WIDTH + 20) break;
  }

  return <G>{blocks}</G>;
}

/** A streetlamp with its pool of light. The signature prop of the whole game. */
function Streetlamp({ p, x, height = 96 }: { p: ScenePalette; x: number; height?: number }) {
  const top = HORIZON - height;
  return (
    <G>
      <Rect x={x - 1.5} y={top} width={3} height={height} fill={p.near} />
      <Path d={`M ${x} ${top} q 0 -8 12 -8`} stroke={p.near} strokeWidth={3} fill="none" />
      <Circle cx={x + 14} cy={top - 6} r={4.5} fill={p.glow} />
      {/* The cone of light, and the pool it throws on wet ground. */}
      <Path
        d={`M ${x + 14} ${top - 4} L ${x - 26} ${HORIZON} L ${x + 54} ${HORIZON} Z`}
        fill={p.glow}
        opacity={0.09}
      />
      <Ellipse cx={x + 14} cy={HORIZON} rx={40} ry={6} fill={p.glow} opacity={0.14} />
    </G>
  );
}

/** The wet ground plane plus a horizontal smear of reflected light. */
function Ground({ p }: { p: ScenePalette }) {
  return (
    <G>
      <Rect x={0} y={HORIZON} width={SCENE_WIDTH} height={SCENE_HEIGHT - HORIZON} fill={p.near} />
      <Rect x={0} y={HORIZON} width={SCENE_WIDTH} height={2} fill={p.glow} opacity={0.18} />
      {/* Reflection streaks: vertical smears, brightest directly under a light source. */}
      {[40, 118, 196, 274, 352].map((x, i) => (
        <Rect
          key={x}
          x={x}
          y={HORIZON + 2}
          width={12 + scatter(i * 2.7) * 26}
          height={SCENE_HEIGHT - HORIZON - 2}
          fill={p.reflection}
          opacity={0.3 + scatter(i * 5.1) * 0.4}
        />
      ))}
    </G>
  );
}

/* ------------------------------------------------------------------ *
 * The locations
 * ------------------------------------------------------------------ */

function NightStreet({ p, detail }: ArtProps) {
  return (
    <G>
      <Buildings p={p} y={HORIZON} color={p.far} seed={3} count={8} minH={60} maxH={140} density={p.windowDensity * 0.5} />
      <Buildings p={p} y={HORIZON} color={p.mid} seed={11} count={6} minH={90} maxH={170} density={p.windowDensity} />
      <Ground p={p} />
      <Streetlamp p={p} x={92} />
      {/* A second lamp, dead — the chapter one text says one working light out of nine. */}
      <G opacity={0.5}>
        <Rect x={296} y={HORIZON - 88} width={3} height={88} fill={p.near} />
        <Path d={`M 297 ${HORIZON - 88} q 0 -8 12 -8`} stroke={p.near} strokeWidth={3} fill="none" />
        <Circle cx={311} cy={HORIZON - 102} r={4.5} fill={p.far} />
      </G>
      {detail === 'busShelter' && (
        <G>
          <Rect x={198} y={HORIZON - 52} width={74} height={52} fill={p.near} opacity={0.9} />
          <Rect x={202} y={HORIZON - 48} width={66} height={34} fill={p.glow} opacity={0.16} />
          <Rect x={206} y={HORIZON - 44} width={26} height={26} fill={p.glow} opacity={0.3} />
        </G>
      )}
    </G>
  );
}

function CentralSquare({ p, detail }: ArtProps) {
  return (
    <G>
      <Buildings p={p} y={HORIZON} color={p.far} seed={21} count={9} minH={50} maxH={110} density={p.windowDensity * 0.6} />
      <Ground p={p} />
      {/* The clock tower. Its face is always lit, because the clock is never off. */}
      <Rect x={182} y={HORIZON - 150} width={40} height={150} fill={p.mid} />
      <Path d="M 182 64 L 202 40 L 222 64 Z" fill={p.mid} />
      <Circle cx={202} cy={92} r={15} fill={p.near} />
      <Circle cx={202} cy={92} r={13} fill={p.glow} opacity={detail === 'clockTower' ? 0.9 : 0.65} />
      {/* Hands reading 00:13 — the minute hand just past the top, the hour hand straight up. */}
      <Rect x={201} y={82} width={2} height={11} fill={p.near} />
      <Rect x={202} y={91} width={9} height={2} fill={p.near} transform="rotate(48 202 92)" />
      <Streetlamp p={p} x={44} height={78} />
      <Streetlamp p={p} x={330} height={78} />
    </G>
  );
}

function Cafe({ p, detail }: ArtProps) {
  const litWindow = detail !== 'dark';
  return (
    <G>
      <Buildings p={p} y={HORIZON} color={p.far} seed={31} count={7} minH={70} maxH={150} density={p.windowDensity * 0.4} />
      {/* The building front, filling most of the frame — this is an interior-adjacent scene. */}
      <Rect x={40} y={HORIZON - 160} width={300} height={160} fill={p.mid} />
      {/* The one lit window on a dead block. */}
      <Rect x={70} y={HORIZON - 130} width={140} height={96} fill={p.glow} opacity={litWindow ? 0.24 : 0.04} />
      <Rect x={76} y={HORIZON - 124} width={128} height={84} fill={p.glow} opacity={litWindow ? 0.34 : 0.05} />
      {/* Twelve tables, implied by silhouettes in the window. */}
      {[92, 128, 164].map((x, i) => (
        <G key={x} opacity={litWindow ? 0.55 : 0.12}>
          <Rect x={x} y={HORIZON - 84} width={22} height={3} fill={p.near} />
          <Rect x={x + 9} y={HORIZON - 81} width={3} height={16} fill={p.near} />
          <Circle cx={x + 11} cy={HORIZON - 92 - scatter(i) * 4} r={5} fill={p.near} />
        </G>
      ))}
      {/* Door and its spill of light onto the pavement. */}
      <Rect x={244} y={HORIZON - 104} width={44} height={104} fill={p.near} />
      <Rect x={250} y={HORIZON - 98} width={32} height={70} fill={p.glow} opacity={litWindow ? 0.2 : 0.03} />
      {litWindow && <Ellipse cx={266} cy={HORIZON} rx={54} ry={8} fill={p.glow} opacity={0.16} />}
      <Ground p={p} />
      <Streetlamp p={p} x={352} height={84} />
    </G>
  );
}

function Library({ p }: ArtProps) {
  return (
    <G>
      <Rect x={0} y={0} width={SCENE_WIDTH} height={HORIZON} fill={p.mid} opacity={0.7} />
      {/* Stacks receding: three rows of shelves, dimmer with depth. */}
      {[0, 1, 2].map((row) => {
        const y = 60 + row * 46;
        const inset = 30 - row * 10;
        return (
          <G key={row} opacity={0.5 + row * 0.2}>
            <Rect x={inset} y={y} width={SCENE_WIDTH - inset * 2} height={38} fill={p.near} />
            {Array.from({ length: 18 }, (_, i) => (
              <Rect
                key={i}
                x={inset + 4 + i * ((SCENE_WIDTH - inset * 2 - 8) / 18)}
                y={y + 4}
                width={((SCENE_WIDTH - inset * 2 - 8) / 18) - 2}
                height={30 - scatter(row * 20 + i) * 8}
                fill={p.far}
                opacity={0.8}
              />
            ))}
          </G>
        );
      })}
      {/* Reading lamps: the only warm thing in the room. */}
      {[110, 290].map((x) => (
        <G key={x}>
          <Path d={`M ${x} 176 l -16 22 l 32 0 Z`} fill={p.near} />
          <Rect x={x - 1.5} y={150} width={3} height={26} fill={p.near} />
          <Ellipse cx={x} cy={200} rx={34} ry={9} fill={p.glow} opacity={0.2} />
        </G>
      ))}
      <Ground p={p} />
    </G>
  );
}

function Subway({ p }: ArtProps) {
  return (
    <G>
      <Rect x={0} y={0} width={SCENE_WIDTH} height={HORIZON} fill={p.near} />
      {/* Tunnel mouth — the dark the train comes out of. */}
      <Path d={`M 150 ${HORIZON} L 150 96 q 50 -40 100 0 L 250 ${HORIZON} Z`} fill="#04050A" />
      {/* Tiled wall either side. */}
      {[0, 1, 2, 3, 4, 5].map((r) =>
        [0, 1, 2].map((c) => (
          <Rect
            key={`${r}-${c}`}
            x={8 + c * 44}
            y={100 + r * 20}
            width={40}
            height={16}
            fill={p.mid}
            opacity={0.7}
          />
        )),
      )}
      {[0, 1, 2, 3, 4, 5].map((r) =>
        [0, 1, 2].map((c) => (
          <Rect
            key={`r${r}-${c}`}
            x={260 + c * 44}
            y={100 + r * 20}
            width={40}
            height={16}
            fill={p.mid}
            opacity={0.7}
          />
        )),
      )}
      {/* Platform edge with its warning stripe, and the departure board. */}
      <Rect x={0} y={HORIZON} width={SCENE_WIDTH} height={SCENE_HEIGHT - HORIZON} fill={p.mid} />
      <Rect x={0} y={HORIZON} width={SCENE_WIDTH} height={4} fill={p.glow} opacity={0.5} />
      <Rect x={286} y={54} width={94} height={34} fill="#04050A" />
      <Rect x={290} y={58} width={86} height={26} fill={p.glow} opacity={0.28} />
      <Rect x={296} y={66} width={38} height={4} fill={p.glow} opacity={0.9} />
      <Rect x={340} y={66} width={26} height={4} fill={p.glow} opacity={0.9} />
    </G>
  );
}

function Park({ p }: ArtProps) {
  return (
    <G>
      <Buildings p={p} y={HORIZON - 30} color={p.far} seed={41} count={8} minH={30} maxH={80} density={p.windowDensity * 0.35} />
      {/* Bare trees. Winter, and the park is described as hollow. */}
      {[60, 150, 250, 340].map((x, i) => (
        <G key={x}>
          <Rect x={x - 3} y={HORIZON - 76 - i * 4} width={6} height={76 + i * 4} fill={p.near} />
          {[-1, 1].map((dir) =>
            [0, 1, 2].map((b) => (
              <Path
                key={`${dir}-${b}`}
                d={`M ${x} ${HORIZON - 52 - b * 14 - i * 4} q ${dir * 16} -10 ${dir * 26} -22`}
                stroke={p.near}
                strokeWidth={2.4}
                fill="none"
              />
            )),
          )}
        </G>
      ))}
      <Ground p={p} />
      {/* A bench, empty. */}
      <G>
        <Rect x={168} y={HORIZON - 20} width={64} height={4} fill={p.near} />
        <Rect x={168} y={HORIZON - 30} width={64} height={4} fill={p.near} />
        <Rect x={172} y={HORIZON - 20} width={4} height={20} fill={p.near} />
        <Rect x={224} y={HORIZON - 20} width={4} height={20} fill={p.near} />
      </G>
      <Streetlamp p={p} x={296} height={70} />
    </G>
  );
}

function Theater({ p, detail }: ArtProps) {
  const interior = detail === 'interior';
  if (interior) {
    return (
      <G>
        <Rect x={0} y={0} width={SCENE_WIDTH} height={SCENE_HEIGHT} fill="#05060B" />
        {/* Stage, seen from the stalls. */}
        <Rect x={60} y={70} width={280} height={100} fill={p.mid} opacity={0.5} />
        <Rect x={60} y={70} width={280} height={100} fill="#04050A" opacity={0.6} />
        {/* Curtains. */}
        <Path d={`M 60 70 L 60 170 q 22 -50 30 -100 Z`} fill={p.near} />
        <Path d={`M 340 70 L 340 170 q -22 -50 -30 -100 Z`} fill={p.near} />
        {/* Rows of seat backs receding toward the stage. */}
        {[0, 1, 2, 3].map((row) => {
          const y = 190 + row * 28;
          const scale = 1 + row * 0.16;
          return (
            <G key={row}>
              {Array.from({ length: 9 }, (_, i) => (
                <Rect
                  key={i}
                  x={30 + i * (340 / 9) - (row * 4)}
                  y={y}
                  width={30 * scale}
                  height={22 * scale}
                  rx={5}
                  fill={p.near}
                  opacity={0.75 + row * 0.06}
                />
              ))}
            </G>
          );
        })}
        {/* Seat thirteen, third row on the left, with the coat over it. */}
        <Rect x={64} y={246} width={36} height={26} rx={6} fill={p.glow} opacity={0.22} />
        {/* The exit sign — the only lit thing in the building. */}
        <Rect x={352} y={92} width={34} height={14} fill={p.glow} opacity={0.65} />
      </G>
    );
  }

  return (
    <G>
      <Buildings p={p} y={HORIZON} color={p.far} seed={51} count={6} minH={60} maxH={130} density={p.windowDensity * 0.3} />
      <Rect x={54} y={HORIZON - 150} width={292} height={150} fill={p.mid} />
      {/* The marquee that still has power, with half its bulbs dead. */}
      <Rect x={74} y={HORIZON - 118} width={252} height={46} fill={p.near} />
      <Rect x={80} y={HORIZON - 112} width={240} height={34} fill={p.glow} opacity={0.18} />
      {Array.from({ length: 18 }, (_, i) => (
        <Circle
          key={i}
          cx={84 + i * 14}
          cy={HORIZON - 124}
          r={3}
          fill={p.glow}
          // Half the letters are out: a stable scatter decides which.
          opacity={scatter(i * 3.7) > 0.5 ? 0.85 : 0.08}
        />
      ))}
      {/* Boarded doors. */}
      {[130, 180, 230].map((x) => (
        <G key={x}>
          <Rect x={x} y={HORIZON - 62} width={40} height={62} fill={p.near} />
          <Rect x={x - 4} y={HORIZON - 44} width={48} height={5} fill={p.far} transform={`rotate(-8 ${x + 20} ${HORIZON - 42})`} />
        </G>
      ))}
      <Ground p={p} />
    </G>
  );
}

function Apartment({ p }: ArtProps) {
  return (
    <G>
      <Rect x={0} y={0} width={SCENE_WIDTH} height={SCENE_HEIGHT} fill={p.mid} opacity={0.55} />
      {/* A room seen from inside: window onto the city, a hook by the door, four pale rectangles. */}
      <Rect x={220} y={44} width={140} height={120} fill={p.near} />
      <Rect x={226} y={50} width={128} height={108} fill={p.skyBottom} />
      {/* City lights through the glass. */}
      {Array.from({ length: 14 }, (_, i) => (
        <Rect
          key={i}
          x={232 + scatter(i * 2.1) * 112}
          y={60 + scatter(i * 5.3) * 88}
          width={4}
          height={5}
          fill={p.glow}
          opacity={0.4 + scatter(i) * 0.5}
        />
      ))}
      <Rect x={220} y={44} width={140} height={6} fill={p.near} />
      <Rect x={286} y={50} width={5} height={108} fill={p.near} />
      {/* The four rectangles where photographs used to hang. */}
      {[
        [40, 60], [96, 60], [40, 118], [96, 118],
      ].map(([x, y]) => (
        <Rect key={`${x}-${y}`} x={x} y={y} width={44} height={38} fill={p.far} opacity={0.55} />
      ))}
      {/* The coat on its hook. */}
      <Rect x={172} y={56} width={4} height={10} fill={p.near} />
      <Path d="M 174 66 q -14 8 -12 46 l 24 0 q 2 -38 -12 -46 Z" fill={p.near} opacity={0.9} />
      <Ground p={p} />
    </G>
  );
}

function Alley({ p }: ArtProps) {
  return (
    <G>
      {/* Walls converging: the alley that is shorter coming back. */}
      <Rect x={0} y={0} width={SCENE_WIDTH} height={SCENE_HEIGHT} fill="#05060B" />
      <Path d={`M 0 0 L 132 74 L 132 ${HORIZON} L 0 ${SCENE_HEIGHT} Z`} fill={p.mid} />
      <Path d={`M ${SCENE_WIDTH} 0 L 268 74 L 268 ${HORIZON} L ${SCENE_WIDTH} ${SCENE_HEIGHT} Z`} fill={p.mid} />
      {/* The far end, lit. */}
      <Rect x={132} y={74} width={136} height={HORIZON - 74} fill={p.skyBottom} />
      <Rect x={132} y={74} width={136} height={HORIZON - 74} fill={p.glow} opacity={0.1} />
      {/* Fire escape stopping one floor short of the ground. */}
      {[0, 1, 2].map((i) => (
        <G key={i}>
          <Rect x={26} y={70 + i * 40} width={92} height={4} fill={p.near} />
          <Rect x={26} y={70 + i * 40} width={4} height={40} fill={p.near} />
          <Rect x={114} y={70 + i * 40} width={4} height={40} fill={p.near} />
        </G>
      ))}
      {/* A single bulb over a service door. */}
      <Circle cx={286} cy={104} r={4} fill={p.glow} />
      <Ellipse cx={286} cy={104} rx={26} ry={20} fill={p.glow} opacity={0.12} />
      <Ground p={p} />
    </G>
  );
}

function HouseThirteen({ p, detail }: ArtProps) {
  if (detail === 'interior') {
    return (
      <G>
        <Rect x={0} y={0} width={SCENE_WIDTH} height={SCENE_HEIGHT} fill="#06070D" />
        {/* Hallway with a stair, and the single worn track down the middle of the floor. */}
        <Rect x={0} y={0} width={SCENE_WIDTH} height={HORIZON} fill={p.mid} opacity={0.4} />
        <Path d={`M 250 ${HORIZON} L 250 60 L 380 60 L 380 ${HORIZON} Z`} fill={p.near} opacity={0.8} />
        {Array.from({ length: 7 }, (_, i) => (
          <Rect key={i} x={250} y={HORIZON - 22 - i * 22} width={130} height={6} fill={p.far} />
        ))}
        <Ground p={p} />
        <Path d={`M 90 ${SCENE_HEIGHT} L 150 ${HORIZON} L 210 ${HORIZON} L 190 ${SCENE_HEIGHT} Z`} fill={p.glow} opacity={0.07} />
        {/* One window at the front, and the chair facing it. */}
        <Rect x={40} y={70} width={70} height={80} fill={p.skyBottom} />
        <Rect x={40} y={70} width={70} height={80} fill={p.glow} opacity={0.1} />
        <Rect x={72} y={70} width={4} height={80} fill={p.near} />
        <G>
          <Rect x={126} y={HORIZON - 54} width={38} height={6} fill={p.near} />
          <Rect x={126} y={HORIZON - 88} width={6} height={40} fill={p.near} />
          <Rect x={128} y={HORIZON - 48} width={5} height={48} fill={p.near} />
          <Rect x={157} y={HORIZON - 48} width={5} height={48} fill={p.near} />
        </G>
      </G>
    );
  }

  return (
    <G>
      <Buildings p={p} y={HORIZON} color={p.far} seed={61} count={4} minH={80} maxH={120} density={p.windowDensity * 0.4} />
      {/* Numbers twelve and fourteen either side, both perfectly ordinary. */}
      <Rect x={10} y={HORIZON - 132} width={112} height={132} fill={p.mid} />
      <Rect x={278} y={HORIZON - 132} width={112} height={132} fill={p.mid} />
      {[30, 298].map((x) => (
        <G key={x}>
          <Rect x={x} y={HORIZON - 108} width={30} height={34} fill={p.glow} opacity={0.16} />
          <Rect x={x + 42} y={HORIZON - 108} width={30} height={34} fill={p.glow} opacity={0.16} />
          <Rect x={x + 20} y={HORIZON - 56} width={34} height={56} fill={p.near} />
        </G>
      ))}
      {/* Number thirteen: narrower, darker, and no lit window anywhere on it. */}
      <Rect x={130} y={HORIZON - 150} width={140} height={150} fill="#0A0912" />
      <Rect x={130} y={HORIZON - 150} width={140} height={150} fill={p.near} opacity={0.5} />
      <Rect x={152} y={HORIZON - 122} width={38} height={44} fill="#05060B" />
      <Rect x={210} y={HORIZON - 122} width={38} height={44} fill="#05060B" />
      <Rect x={176} y={HORIZON - 62} width={48} height={62} fill="#05060B" />
      {detail === 'openDoor' && (
        <>
          <Rect x={176} y={HORIZON - 62} width={48} height={62} fill={p.glow} opacity={0.14} />
          <Ellipse cx={200} cy={HORIZON} rx={40} ry={7} fill={p.glow} opacity={0.12} />
        </>
      )}
      {/* The number plate, the one thing on the house that catches light. */}
      <Rect x={232} y={HORIZON - 58} width={12} height={14} fill={p.glow} opacity={0.55} />
      <Ground p={p} />
      <Streetlamp p={p} x={60} height={88} />
    </G>
  );
}

/* ------------------------------------------------------------------ *
 * Dispatch
 * ------------------------------------------------------------------ */

const ART: Record<LocationId, (props: ArtProps) => React.JSX.Element> = {
  nightStreet: NightStreet,
  centralSquare: CentralSquare,
  cafe: Cafe,
  library: Library,
  subway: Subway,
  park: Park,
  theater: Theater,
  apartment: Apartment,
  alley: Alley,
  houseThirteen: HouseThirteen,
};

/** Renders one location's layers in the scene palette handed to it. */
export function LocationArt({
  location,
  p,
  detail,
}: {
  location: LocationId;
  p: ScenePalette;
  detail?: string;
}) {
  const Art = ART[location] ?? NightStreet;
  return <Art p={p} detail={detail} />;
}
