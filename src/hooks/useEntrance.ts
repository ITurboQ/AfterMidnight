/**
 * Screen and list-item entrances.
 *
 * A fade plus a few pixels of upward travel. No scale, so there is nothing to overshoot, and no
 * spring, so there is nothing to bounce — the two rules `npm run audit:motion` enforces.
 */

import { useEffect } from 'react';
import {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withTiming,
  type AnimatedStyle,
} from 'react-native-reanimated';
import type { ViewStyle } from 'react-native';

import { motion } from '../theme';

/**
 * Fades content in on mount.
 *
 * `index` staggers a list: each row starts a little after the one above it, which reads as the
 * page settling rather than everything arriving at once. The stagger is capped so a long list
 * does not leave its last row waiting seconds to appear.
 */
export function useEntrance(index = 0, distance = 10): AnimatedStyle<ViewStyle> {
  const progress = useSharedValue(0);

  useEffect(() => {
    const delay = Math.min(index * 45, 360);
    progress.value = withDelay(
      delay,
      withTiming(1, { duration: motion.normal, easing: Easing.out(Easing.ease) }),
    );
  }, [index, progress]);

  return useAnimatedStyle(() => ({
    opacity: progress.value,
    transform: [{ translateY: (1 - progress.value) * distance }],
  }));
}

/** A plain fade with no travel, for backdrops and overlays. */
export function useFadeIn(duration: number = motion.normal, delay = 0): AnimatedStyle<ViewStyle> {
  const progress = useSharedValue(0);

  useEffect(() => {
    progress.value = withDelay(delay, withTiming(1, { duration, easing: Easing.inOut(Easing.ease) }));
  }, [delay, duration, progress]);

  return useAnimatedStyle(() => ({ opacity: progress.value }));
}
