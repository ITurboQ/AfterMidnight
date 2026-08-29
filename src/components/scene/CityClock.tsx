/**
 * The in-fiction clock.
 *
 * Sits in the corner of the story screen reading the time the *city* thinks it is. At 00:13 it
 * changes colour and holds a slow pulse, which is the only piece of UI in the game that reacts to
 * the anomaly directly — everything else about 00:13 happens in the fiction.
 *
 * The pulse is an opacity fade on a timing curve. No scale, no spring: a clock that bounced would
 * be comic, and this one is meant to be the opposite.
 */

import { useEffect } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withTiming,
} from 'react-native-reanimated';

import { motion, palette, radius, spacing, type as typeScale } from '../../theme';
import { formatClock, isAnomalyMinute } from '../../domain/state';

export function CityClock({ minute, compact = false }: { minute: number; compact?: boolean }) {
  const anomalous = isAnomalyMinute(minute);
  const pulse = useSharedValue(1);

  useEffect(() => {
    if (!anomalous) {
      pulse.value = withTiming(1, { duration: motion.quick });
      return;
    }
    // A long, even breath. Fast enough to notice on a second glance, slow enough that it never
    // competes with the prose for attention.
    pulse.value = withRepeat(
      withTiming(0.45, { duration: 1600, easing: Easing.inOut(Easing.ease) }),
      -1,
      true,
    );
  }, [anomalous, pulse]);

  const glow = useAnimatedStyle(() => ({ opacity: pulse.value }));

  return (
    <View
      style={[
        styles.frame,
        compact && styles.compact,
        anomalous && styles.frameAnomalous,
      ]}
      accessibilityRole="text"
      accessibilityLabel={`City clock, ${formatClock(minute)}${anomalous ? ', anomalous' : ''}`}
    >
      <Animated.View style={[styles.glow, anomalous && styles.glowAnomalous, glow]} />
      <Text
        style={[styles.time, compact && styles.timeCompact, anomalous && styles.timeAnomalous]}
        // The clock is a fixed-width reading; letting it scale with the OS font setting would
        // push it out of its frame at the largest steps.
        allowFontScaling={false}
      >
        {formatClock(minute)}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  frame: {
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs + 2,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: palette.fog,
    backgroundColor: palette.scrim,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
  },
  compact: {
    paddingHorizontal: spacing.sm,
    paddingVertical: 2,
  },
  frameAnomalous: {
    borderColor: palette.plum,
  },
  glow: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: palette.amberGlow,
    opacity: 0.6,
  },
  glowAnomalous: {
    backgroundColor: palette.plumGlow,
  },
  time: {
    color: palette.amberSoft,
    fontSize: typeScale.label.size,
    fontWeight: typeScale.label.weight,
    letterSpacing: 2,
    fontVariant: ['tabular-nums'],
  },
  timeCompact: {
    fontSize: typeScale.caption.size,
    letterSpacing: 1.5,
  },
  timeAnomalous: {
    color: palette.plumBright,
  },
});
