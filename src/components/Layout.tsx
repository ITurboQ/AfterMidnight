/**
 * Screen scaffolding: safe-area handling, headers, panels and dividers.
 *
 * The header is a component rather than a navigator option because every screen in this game
 * needs the same thing — a back affordance, a title, and optionally the city clock — over a
 * backdrop that the navigator knows nothing about.
 */

import React from 'react';
import { ScrollView, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ChevronLeft } from 'lucide-react-native';

import { palette, radius, spacing } from '../theme';
import { useResponsive } from '../hooks/useResponsive';
import { Pressed } from './Buttons';
import { Type } from './Typography';

/**
 * A screen container.
 *
 * Applies the safe-area insets manually rather than using `SafeAreaView`, because the backdrop
 * must run edge to edge underneath the notch while the content stays clear of it.
 */
export function Screen({
  children,
  style,
  padded = true,
}: {
  children: React.ReactNode;
  style?: StyleProp<ViewStyle>;
  padded?: boolean;
}) {
  const insets = useSafeAreaInsets();
  const { gutter } = useResponsive();

  return (
    <View
      style={[
        styles.screen,
        {
          paddingTop: insets.top,
          paddingBottom: insets.bottom,
          paddingHorizontal: padded ? gutter : 0,
        },
        style,
      ]}
    >
      {children}
    </View>
  );
}

/** A scrolling body with sane bottom padding, so the last row is never under the gesture bar. */
export function Body({
  children,
  contentStyle,
  testID,
}: {
  children: React.ReactNode;
  contentStyle?: StyleProp<ViewStyle>;
  testID?: string;
}) {
  return (
    <ScrollView
      style={styles.body}
      contentContainerStyle={[styles.bodyContent, contentStyle]}
      showsVerticalScrollIndicator={false}
      testID={testID}
    >
      {children}
    </ScrollView>
  );
}

export function Header({
  title,
  subtitle,
  onBack,
  right,
}: {
  title: string;
  subtitle?: string;
  onBack?: () => void;
  right?: React.ReactNode;
}) {
  return (
    <View style={styles.header}>
      {onBack ? (
        <Pressed onPress={onBack} accessibilityLabel="Go back" style={styles.back} testID="back">
          <ChevronLeft size={22} color={palette.textMuted} />
        </Pressed>
      ) : (
        <View style={styles.back} />
      )}

      <View style={styles.headerText}>
        <Type variant="heading" numberOfLines={1}>
          {title}
        </Type>
        {subtitle ? (
          <Type variant="caption" tone="faint" numberOfLines={1}>
            {subtitle}
          </Type>
        ) : null}
      </View>

      <View style={styles.headerRight}>{right}</View>
    </View>
  );
}

/** A raised surface. The only container style in the app. */
export function Panel({
  children,
  style,
  tone = 'default',
}: {
  children: React.ReactNode;
  style?: StyleProp<ViewStyle>;
  tone?: 'default' | 'accent' | 'sunken';
}) {
  return (
    <View
      style={[
        styles.panel,
        tone === 'accent' && styles.panelAccent,
        tone === 'sunken' && styles.panelSunken,
        style,
      ]}
    >
      {children}
    </View>
  );
}

/** A labelled group of rows on the settings and creator screens. */
export function Section({
  label,
  children,
  style,
}: {
  label: string;
  children: React.ReactNode;
  style?: StyleProp<ViewStyle>;
}) {
  return (
    <View style={[styles.section, style]}>
      <Type variant="label" tone="faint" caps style={styles.sectionLabel}>
        {label}
      </Type>
      {children}
    </View>
  );
}

export function Divider() {
  return <View style={styles.divider} />;
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
  },
  body: {
    flex: 1,
  },
  bodyContent: {
    paddingBottom: spacing.xxxl,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: spacing.md,
    gap: spacing.sm,
  },
  back: {
    width: 34,
    height: 34,
    borderRadius: radius.sm,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerText: {
    flex: 1,
  },
  headerRight: {
    minWidth: 34,
    alignItems: 'flex-end',
  },
  panel: {
    backgroundColor: palette.slate,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: palette.fog,
    padding: spacing.lg,
  },
  panelAccent: {
    borderColor: palette.plum,
  },
  panelSunken: {
    backgroundColor: palette.night,
    borderColor: palette.fog,
  },
  section: {
    marginTop: spacing.xl,
    gap: spacing.sm,
  },
  sectionLabel: {
    marginBottom: spacing.xs,
  },
  divider: {
    height: 1,
    backgroundColor: palette.fog,
    marginVertical: spacing.md,
  },
});
