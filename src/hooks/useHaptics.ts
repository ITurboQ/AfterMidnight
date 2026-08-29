/**
 * Haptics, respecting the player's setting.
 *
 * Every call is fire-and-forget and swallows its own errors: a device with no vibrator, or one
 * where the OS has revoked the permission, must not take a button press down with it.
 */

import { useCallback, useMemo } from 'react';
import * as Haptics from 'expo-haptics';

import { useSettings } from '../app/SettingsProvider';

export function useHaptics() {
  const { settings } = useSettings();
  const enabled = settings.hapticsEnabled;

  const tap = useCallback(() => {
    if (!enabled) return;
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
  }, [enabled]);

  const select = useCallback(() => {
    if (!enabled) return;
    Haptics.selectionAsync().catch(() => {});
  }, [enabled]);

  /** Used when the story lands on 00:13 — the one moment the game taps the player on the wrist. */
  const anomaly = useCallback(() => {
    if (!enabled) return;
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning).catch(() => {});
  }, [enabled]);

  return useMemo(() => ({ tap, select, anomaly }), [tap, select, anomaly]);
}
