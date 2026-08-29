/**
 * The scene backdrop.
 *
 * Renders a location through its scene palette, adds weather and a vignette, and cross-dissolves
 * whenever the scene changes. Two copies of the art are kept mounted during a change — the
 * outgoing one fading out over the incoming one — because a hard swap on a full-screen image is
 * the single most jarring thing a visual novel can do between two lines of dialogue.
 *
 * All motion here is `withTiming`. There is no spring in this file and no scale above 1.
 */

import { useEffect, useMemo, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withTiming,
} from 'react-native-reanimated';
import Svg, { Defs, Ellipse, G, LinearGradient, Rect, Stop } from 'react-native-svg';

import { motion, palette } from '../../theme';
import type { SceneRef } from '../../types/story';
import { LocationArt, SCENE_HEIGHT, SCENE_WIDTH } from './locationArt';
import { scatter, scenePalette, weatherSpec } from './palette';

/* ------------------------------------------------------------------ *
 * Overlays
 * ------------------------------------------------------------------ */

/**
 * Rain, as two offset sheets of streaks scrolling on a loop.
 *
 * Two layers rather than one so the fall never visibly restarts: the second is half a cycle
 * behind, and the seam of one is always covered by the middle of the other. Animating a single
 * transform per sheet keeps this at two animated nodes regardless of drop count.
 */
function Rain({ count, streak, opacity }: { count: number; streak: number; opacity: number }) {
  const offset = useSharedValue(0);

  useEffect(() => {
    if (count === 0) return;
    offset.value = 0;
    offset.value = withRepeat(
      withTiming(1, { duration: 900, easing: Easing.linear }),
      -1,
      false,
    );
  }, [count, offset]);

  const drops = useMemo(
    () =>
      Array.from({ length: count }, (_, i) => ({
        x: scatter(i * 1.7) * SCENE_WIDTH,
        y: scatter(i * 3.1) * SCENE_HEIGHT,
        len: streak * (0.6 + scatter(i * 5.9) * 0.7),
        o: 0.3 + scatter(i * 7.3) * 0.7,
      })),
    [count, streak],
  );

  const sheetA = useAnimatedStyle(() => ({
    transform: [{ translateY: offset.value * SCENE_HEIGHT }],
  }));
  const sheetB = useAnimatedStyle(() => ({
    transform: [{ translateY: (offset.value - 1) * SCENE_HEIGHT }],
  }));

  if (count === 0) return null;

  const sheet = (
    <Svg
      width="100%"
      height="100%"
      viewBox={`0 0 ${SCENE_WIDTH} ${SCENE_HEIGHT}`}
      preserveAspectRatio="xMidYMid slice"
    >
      <G opacity={opacity}>
        {drops.map((d, i) => (
          <Rect
            key={i}
            x={d.x}
            y={d.y}
            width={1.2}
            height={d.len}
            fill={palette.rain}
            opacity={d.o}
            // Rain falls slightly off vertical; a perfectly vertical streak reads as a scratch.
            transform={`rotate(9 ${d.x} ${d.y})`}
          />
        ))}
      </G>
    </Svg>
  );

  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none">
      <Animated.View style={[StyleSheet.absoluteFill, sheetA]}>{sheet}</Animated.View>
      <Animated.View style={[StyleSheet.absoluteFill, sheetB]}>{sheet}</Animated.View>
    </View>
  );
}

/** A slow horizontal fog bank. One animated transform, drifting a long way across a long time. */
function Fog({ amount }: { amount: number }) {
  const drift = useSharedValue(0);

  useEffect(() => {
    if (amount === 0) return;
    drift.value = 0;
    drift.value = withRepeat(
      withTiming(1, { duration: motion.drift, easing: Easing.inOut(Easing.ease) }),
      -1,
      true,
    );
  }, [amount, drift]);

  const style = useAnimatedStyle(() => ({
    transform: [{ translateX: -18 + drift.value * 36 }],
  }));

  if (amount === 0) return null;

  return (
    <Animated.View style={[StyleSheet.absoluteFill, style]} pointerEvents="none">
      <Svg
        width="100%"
        height="100%"
        viewBox={`0 0 ${SCENE_WIDTH} ${SCENE_HEIGHT}`}
        preserveAspectRatio="xMidYMid slice"
      >
        <G opacity={amount}>
          <Ellipse cx={120} cy={196} rx={200} ry={34} fill={palette.mist} />
          <Ellipse cx={300} cy={214} rx={230} ry={28} fill={palette.mist} />
          <Ellipse cx={210} cy={168} rx={170} ry={22} fill={palette.mist} opacity={0.7} />
        </G>
      </Svg>
    </Animated.View>
  );
}

/** Corner darkening. Pulls the eye to the middle and hides the edges of the flat art. */
function Vignette() {
  return (
    <Svg style={StyleSheet.absoluteFill} pointerEvents="none">
      <Defs>
        <LinearGradient id="vTop" x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor={palette.vignette} stopOpacity={0.95} />
          <Stop offset="1" stopColor={palette.vignette} stopOpacity={0} />
        </LinearGradient>
        <LinearGradient id="vBottom" x1="0" y1="1" x2="0" y2="0">
          <Stop offset="0" stopColor={palette.vignette} stopOpacity={1} />
          <Stop offset="1" stopColor={palette.vignette} stopOpacity={0} />
        </LinearGradient>
      </Defs>
      <Rect x="0" y="0" width="100%" height="34%" fill="url(#vTop)" />
      <Rect x="0" y="62%" width="100%" height="38%" fill="url(#vBottom)" />
    </Svg>
  );
}

/* ------------------------------------------------------------------ *
 * One rendered scene
 * ------------------------------------------------------------------ */

/**
 * A single scene's art, with its slow parallax drift.
 *
 * The drift is a few pixels of horizontal travel over eighteen seconds. It is meant to be felt
 * rather than seen — a still backdrop behind a long passage of prose reads as a dead screen, and
 * anything faster reads as a bug.
 */
function SceneArt({ scene, drifting }: { scene: SceneRef; drifting: boolean }) {
  const drift = useSharedValue(0);
  const p = useMemo(() => scenePalette(scene.light), [scene.light]);
  const w = useMemo(() => weatherSpec(scene.weather), [scene.weather]);

  useEffect(() => {
    if (!drifting) return;
    drift.value = withRepeat(
      withTiming(1, { duration: motion.drift, easing: Easing.inOut(Easing.ease) }),
      -1,
      true,
    );
  }, [drifting, drift]);

  const style = useAnimatedStyle(() => ({
    transform: [{ translateX: -6 + drift.value * 12 }],
  }));

  return (
    <View style={StyleSheet.absoluteFill}>
      <Animated.View style={[StyleSheet.absoluteFill, style]}>
        <Svg
          width="100%"
          height="100%"
          viewBox={`0 0 ${SCENE_WIDTH} ${SCENE_HEIGHT}`}
          preserveAspectRatio="xMidYMid slice"
        >
          <Defs>
            <LinearGradient id={`sky-${scene.light ?? 'x'}`} x1="0" y1="0" x2="0" y2="1">
              <Stop offset="0" stopColor={p.skyTop} />
              <Stop offset="1" stopColor={p.skyBottom} />
            </LinearGradient>
          </Defs>
          <Rect
            x="0"
            y="0"
            width={SCENE_WIDTH}
            height={SCENE_HEIGHT}
            fill={`url(#sky-${scene.light ?? 'x'})`}
          />
          <LocationArt location={scene.location} p={p} detail={scene.detail} />
          {/* The grade wash — this is what makes 00:13 look like 00:13. */}
          {p.washOpacity > 0 && (
            <Rect
              x="0"
              y="0"
              width={SCENE_WIDTH}
              height={SCENE_HEIGHT}
              fill={p.wash}
              opacity={p.washOpacity}
            />
          )}
        </Svg>
      </Animated.View>
      <Fog amount={w.fog} />
      <Rain count={w.drops} streak={w.streak} opacity={w.rainOpacity} />
    </View>
  );
}

/* ------------------------------------------------------------------ *
 * The cross-dissolve
 * ------------------------------------------------------------------ */

function sceneKey(scene: SceneRef | null): string {
  if (!scene) return 'none';
  return `${scene.location}|${scene.weather ?? ''}|${scene.light ?? ''}|${scene.detail ?? ''}`;
}

export interface BackdropProps {
  scene: SceneRef | null;
  /** Disables rain, fog and drift. Wired to the "reduced motion" setting. */
  reducedMotion?: boolean;
  /** Dims the whole backdrop, so prose laid over it stays readable. */
  dim?: number;
}

export function Backdrop({ scene, reducedMotion = false, dim = 0 }: BackdropProps) {
  const key = sceneKey(scene);
  const [current, setCurrent] = useState<SceneRef | null>(scene);
  const [previous, setPrevious] = useState<SceneRef | null>(null);
  const previousKey = useRef(key);

  const fade = useSharedValue(1);

  useEffect(() => {
    if (previousKey.current === key) return;
    // Keep the outgoing scene mounted underneath and fade the new one in on top of it.
    setPrevious(current);
    setCurrent(scene);
    previousKey.current = key;

    fade.value = 0;
    fade.value = withTiming(1, {
      duration: motion.scene,
      easing: Easing.inOut(Easing.ease),
    });
    // The outgoing copy is dropped once it is fully covered, so only one scene stays mounted
    // between transitions.
    const timer = setTimeout(() => setPrevious(null), motion.scene + 40);
    return () => clearTimeout(timer);
  }, [key, scene, current, fade]);

  const incoming = useAnimatedStyle(() => ({ opacity: fade.value }));

  const effective = useMemo(() => {
    if (!current) return null;
    // Reduced motion strips the weather layers but keeps the colour grade, so the anomaly is
    // still legible to a player who has turned the rain off.
    return reducedMotion ? { ...current, weather: 'clear' as const } : current;
  }, [current, reducedMotion]);

  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none">
      <View style={styles.base} />
      {previous && (
        <SceneArt
          scene={reducedMotion ? { ...previous, weather: 'clear' } : previous}
          drifting={!reducedMotion}
        />
      )}
      {effective && (
        <Animated.View style={[StyleSheet.absoluteFill, incoming]}>
          <SceneArt scene={effective} drifting={!reducedMotion} />
        </Animated.View>
      )}
      <Vignette />
      {dim > 0 && <View style={[StyleSheet.absoluteFill, { backgroundColor: palette.ink, opacity: dim }]} />}
    </View>
  );
}

const styles = StyleSheet.create({
  base: { ...StyleSheet.absoluteFillObject, backgroundColor: palette.ink },
});
