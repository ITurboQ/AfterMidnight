/**
 * Loading, empty and error states.
 *
 * The brief calls for all three to be real. They are the screens a player sees on their worst
 * day — a fresh install, an empty diary, a save that went bad — so they get the same care as the
 * story screen, not a spinner and an apology.
 */

import React, { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withRepeat,
  withTiming,
} from 'react-native-reanimated';
import { AlertTriangle, RefreshCw, Trash2 } from 'lucide-react-native';

import { palette, radius, spacing } from '../theme';
import { Button } from './Buttons';
import { Panel } from './Layout';
import { Type } from './Typography';

/* ------------------------------------------------------------------ *
 * Loading
 * ------------------------------------------------------------------ */

/**
 * The chapter loader.
 *
 * Three falling marks and a line of text, on brand and deliberately unhurried. Not an
 * `ActivityIndicator`: a stock spinner in the middle of a rain-soaked night scene is the single
 * clearest signal that an app was assembled rather than designed.
 */
export function LoadingState({
  message = 'The city is remembering...',
  compact = false,
}: {
  message?: string;
  compact?: boolean;
}) {
  return (
    <View style={[styles.centre, compact && styles.compact]} accessibilityRole="progressbar">
      <View style={styles.rainRow}>
        {[0, 1, 2].map((i) => (
          <Drop key={i} index={i} />
        ))}
      </View>
      <Type variant="caption" tone="faint" align="center" style={styles.loadingText}>
        {message}
      </Type>
    </View>
  );
}

/** One falling mark. Opacity and translate only — nothing here scales. */
function Drop({ index }: { index: number }) {
  const progress = useSharedValue(0);

  useEffect(() => {
    progress.value = withDelay(
      index * 220,
      withRepeat(withTiming(1, { duration: 1300, easing: Easing.in(Easing.ease) }), -1, false),
    );
  }, [index, progress]);

  const style = useAnimatedStyle(() => ({
    opacity: progress.value < 0.15 ? progress.value / 0.15 : 1 - progress.value,
    transform: [{ translateY: progress.value * 26 }],
  }));

  return <Animated.View style={[styles.drop, style]} />;
}

/* ------------------------------------------------------------------ *
 * Empty
 * ------------------------------------------------------------------ */

/**
 * An empty collection.
 *
 * Written in the protagonist's voice rather than the app's, because an empty diary in this game
 * is a story fact — you have not found anything yet — and not a system condition.
 */
export function EmptyState({
  icon,
  title,
  body,
  action,
}: {
  icon?: React.ReactNode;
  title: string;
  body: string;
  action?: { label: string; onPress: () => void };
}) {
  return (
    <View style={styles.centre}>
      {icon ? <View style={styles.emptyIcon}>{icon}</View> : null}
      <Type variant="heading" tone="muted" align="center">
        {title}
      </Type>
      <Type variant="body" tone="faint" align="center" style={styles.emptyBody}>
        {body}
      </Type>
      {action ? (
        <Button label={action.label} onPress={action.onPress} tone="primary" style={styles.emptyAction} />
      ) : null}
    </View>
  );
}

/* ------------------------------------------------------------------ *
 * Error / recovery
 * ------------------------------------------------------------------ */

/**
 * The corrupted-save recovery flow.
 *
 * Shows what is actually wrong — the strings come from `repositories.diagnose()`, not from a
 * generic message — and offers two real actions. Retrying first matters: a transient failure
 * (the database was locked by a backup, the disk was momentarily full) should not cost anybody
 * their progress, so the destructive option is second and visually quieter.
 */
export function ErrorState({
  title = 'Something in the city has come loose',
  problems,
  onRetry,
  onRebuild,
  busy = false,
}: {
  title?: string;
  problems: string[];
  onRetry: () => void;
  onRebuild: () => void;
  busy?: boolean;
}) {
  return (
    <View style={styles.errorWrap}>
      <Panel tone="accent">
        <View style={styles.errorHead}>
          <AlertTriangle size={22} color={palette.amber} />
          <Type variant="heading" style={styles.errorTitle}>
            {title}
          </Type>
        </View>

        <Type variant="body" tone="muted" style={styles.errorBody}>
          Your save could not be read. Nothing has been deleted yet — you can try again first.
        </Type>

        {problems.length > 0 && (
          <View style={styles.problems}>
            {problems.map((problem) => (
              <Type key={problem} variant="caption" tone="faint" style={styles.problem}>
                {problem}
              </Type>
            ))}
          </View>
        )}

        <Button
          label="Try again"
          tone="primary"
          onPress={onRetry}
          busy={busy}
          icon={<RefreshCw size={16} color={palette.plumBright} />}
          style={styles.errorAction}
        />
        <Button
          label="Start over with a clean save"
          tone="danger"
          onPress={onRebuild}
          busy={busy}
          icon={<Trash2 size={16} color={palette.danger} />}
          style={styles.errorAction}
        />
        <Type variant="caption" tone="faint" align="center" style={styles.errorFoot}>
          Starting over rebuilds the database and clears all progress. It cannot be undone.
        </Type>
      </Panel>
    </View>
  );
}

const styles = StyleSheet.create({
  centre: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: spacing.xl,
    gap: spacing.sm,
  },
  compact: {
    flex: 0,
    paddingVertical: spacing.xxl,
  },
  rainRow: {
    flexDirection: 'row',
    gap: spacing.md,
    height: 44,
    marginBottom: spacing.sm,
  },
  drop: {
    width: 2,
    height: 18,
    borderRadius: 1,
    backgroundColor: palette.plumBright,
  },
  loadingText: {
    marginTop: spacing.sm,
  },
  emptyIcon: {
    marginBottom: spacing.md,
    opacity: 0.5,
  },
  emptyBody: {
    marginTop: spacing.sm,
    maxWidth: 320,
  },
  emptyAction: {
    marginTop: spacing.xl,
    minWidth: 200,
  },
  errorWrap: {
    flex: 1,
    justifyContent: 'center',
    padding: spacing.lg,
  },
  errorHead: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  errorTitle: {
    flex: 1,
  },
  errorBody: {
    marginTop: spacing.md,
  },
  problems: {
    marginTop: spacing.md,
    padding: spacing.md,
    borderRadius: radius.sm,
    backgroundColor: palette.night,
    gap: spacing.xs,
  },
  problem: {
    fontVariant: ['tabular-nums'],
  },
  errorAction: {
    marginTop: spacing.md,
  },
  errorFoot: {
    marginTop: spacing.md,
  },
});
