/**
 * Buttons and pressables.
 *
 * All custom — the brief rules out default Material components, and a stock `Button` would look
 * wrong in a game that is otherwise entirely hand-drawn.
 *
 * Press feedback is an **opacity** change, never a scale. A scale that dips below 1 and returns is
 * the cheapest way to accidentally ship the springy feel the brief rules out, and opacity reads
 * just as responsive on a dark UI.
 */

import React, { useCallback } from 'react';
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  View,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';

import { motion, palette, radius, spacing } from '../theme';
import { useHaptics } from '../hooks/useHaptics';
import { Type } from './Typography';

/**
 * The pressable and the animated node are the *same* element.
 *
 * Wrapping a plain `Pressable` around an inner `Animated.View` and putting the caller's style on
 * the inner view looks equivalent and is not: a layout style like `flex: 1` would land on the
 * child instead of on the element that is actually a row item, so the button would size to its
 * content while its content sized to the button. In practice that collapsed the label to zero
 * width — the two paired buttons on the menu rendered as bare icons, and only on a device.
 */
const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

/* ------------------------------------------------------------------ *
 * Press feedback
 * ------------------------------------------------------------------ */

/**
 * A pressable that fades on press.
 *
 * Wraps children rather than styling them, so it works for a text button, a card, or a swatch
 * without any of them knowing about press states.
 */
export function Pressed({
  onPress,
  disabled,
  style,
  children,
  haptic = 'light',
  accessibilityLabel,
  accessibilityRole = 'button',
  accessibilityState,
  testID,
}: {
  onPress?: () => void;
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
  children: React.ReactNode;
  haptic?: 'light' | 'selection' | 'none';
  accessibilityLabel?: string;
  accessibilityRole?: 'button' | 'radio' | 'tab' | 'link';
  accessibilityState?: { selected?: boolean; disabled?: boolean };
  testID?: string;
}) {
  const opacity = useSharedValue(1);
  const { tap, select } = useHaptics();

  const animated = useAnimatedStyle(() => ({ opacity: opacity.value }));

  const onPressIn = useCallback(() => {
    opacity.value = withTiming(0.62, { duration: motion.instant, easing: Easing.out(Easing.ease) });
  }, [opacity]);

  const onPressOut = useCallback(() => {
    opacity.value = withTiming(1, { duration: motion.quick, easing: Easing.out(Easing.ease) });
  }, [opacity]);

  const handlePress = useCallback(() => {
    if (disabled) return;
    if (haptic === 'light') tap();
    else if (haptic === 'selection') select();
    onPress?.();
  }, [disabled, haptic, onPress, select, tap]);

  return (
    <AnimatedPressable
      onPress={handlePress}
      onPressIn={onPressIn}
      onPressOut={onPressOut}
      disabled={disabled}
      accessibilityRole={accessibilityRole}
      accessibilityLabel={accessibilityLabel}
      accessibilityState={{ disabled, ...accessibilityState }}
      testID={testID}
      // A generous hit slop: this is a game read one-handed in the dark.
      hitSlop={6}
      style={[animated, disabled && styles.disabled, style]}
    >
      {children}
    </AnimatedPressable>
  );
}

/* ------------------------------------------------------------------ *
 * Primary / secondary buttons
 * ------------------------------------------------------------------ */

export type ButtonTone = 'primary' | 'secondary' | 'ghost' | 'danger';

export function Button({
  label,
  onPress,
  tone = 'secondary',
  disabled = false,
  busy = false,
  icon,
  style,
  testID,
}: {
  label: string;
  onPress?: () => void;
  tone?: ButtonTone;
  disabled?: boolean;
  busy?: boolean;
  icon?: React.ReactNode;
  style?: StyleProp<ViewStyle>;
  testID?: string;
}) {
  return (
    <Pressed
      onPress={onPress}
      disabled={disabled || busy}
      accessibilityLabel={label}
      testID={testID}
      style={[styles.button, TONE_STYLE[tone], style]}
    >
      <View style={styles.buttonRow}>
        {busy ? (
          <ActivityIndicator size="small" color={palette.plumBright} />
        ) : (
          <>
            {icon}
            <Type
              variant="heading"
              tone={tone === 'primary' ? 'primary' : tone === 'danger' ? 'danger' : 'muted'}
              style={icon ? styles.labelWithIcon : undefined}
            >
              {label}
            </Type>
          </>
        )}
      </View>
    </Pressed>
  );
}

const TONE_STYLE: Record<ButtonTone, ViewStyle> = {
  primary: {
    backgroundColor: palette.slate,
    borderColor: palette.plum,
  },
  secondary: {
    backgroundColor: palette.slate,
    borderColor: palette.fog,
  },
  ghost: {
    backgroundColor: 'transparent',
    borderColor: palette.fog,
  },
  danger: {
    backgroundColor: 'transparent',
    borderColor: palette.danger,
  },
};

/* ------------------------------------------------------------------ *
 * Chips — filters and option pickers
 * ------------------------------------------------------------------ */

export function Chip({
  label,
  selected = false,
  onPress,
  count,
  testID,
}: {
  label: string;
  selected?: boolean;
  onPress?: () => void;
  /** Shown as a trailing badge, e.g. the number of diary entries of this type. */
  count?: number;
  testID?: string;
}) {
  return (
    <Pressed
      onPress={onPress}
      haptic="selection"
      accessibilityRole="radio"
      accessibilityState={{ selected }}
      accessibilityLabel={count === undefined ? label : `${label}, ${count}`}
      testID={testID}
      style={[styles.chip, selected && styles.chipSelected]}
    >
      <Type variant="caption" tone={selected ? 'plum' : 'muted'}>
        {label}
      </Type>
      {count !== undefined && (
        <Type variant="caption" tone={selected ? 'plum' : 'faint'} style={styles.chipCount}>
          {count}
        </Type>
      )}
    </Pressed>
  );
}

const styles = StyleSheet.create({
  button: {
    borderWidth: 1,
    borderRadius: radius.md,
    paddingVertical: spacing.md + 2,
    paddingHorizontal: spacing.lg,
  },
  buttonRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
  },
  labelWithIcon: {
    marginLeft: 2,
  },
  disabled: {
    opacity: 0.4,
  },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm - 1,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: palette.fog,
    backgroundColor: palette.slate,
  },
  chipSelected: {
    borderColor: palette.plum,
    backgroundColor: palette.plumGlow,
  },
  chipCount: {
    fontVariant: ['tabular-nums'],
  },
});
