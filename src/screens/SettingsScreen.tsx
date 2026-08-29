/**
 * Settings: audio, text speed, save management.
 *
 * Also the app's honesty page. The privacy block is not marketing — it states what the build
 * actually does, and every claim on it is enforced somewhere else in the repo (no INTERNET
 * permission in the release manifest, no analytics dependency, no account code path).
 */

import { useCallback, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { AlertTriangle, Trash2 } from 'lucide-react-native';

import { palette, radius, spacing } from '../theme';
import { Backdrop } from '../components/scene/Backdrop';
import { Button, Chip, Pressed } from '../components/Buttons';
import { Body, Header, Panel, Screen, Section } from '../components/Layout';
import { Type } from '../components/Typography';
import { useResponsive } from '../hooks/useResponsive';
import { useGame } from '../app/GameProvider';
import { useSettings } from '../app/SettingsProvider';
import { APP_VERSION } from '../app/version';
import type { TextSpeed } from '../types/game';
import type { RootStackParamList } from '../navigation/types';

type Props = NativeStackScreenProps<RootStackParamList, 'Settings'>;

const SPEEDS: { id: TextSpeed; label: string }[] = [
  { id: 'slow', label: 'Slow' },
  { id: 'normal', label: 'Normal' },
  { id: 'fast', label: 'Fast' },
  { id: 'instant', label: 'Instant' },
];

export function SettingsScreen({ navigation }: Props) {
  const { settings, update } = useSettings();
  const { save, resetAll } = useGame();
  const { measure } = useResponsive();
  const [confirmingReset, setConfirmingReset] = useState(false);
  const [busy, setBusy] = useState(false);

  const onReset = useCallback(async () => {
    setBusy(true);
    try {
      await resetAll();
      setConfirmingReset(false);
      navigation.navigate('Menu');
    } finally {
      setBusy(false);
    }
  }, [navigation, resetAll]);

  return (
    <View style={styles.root}>
      <Backdrop
        scene={{ location: 'apartment', weather: 'rain', light: 'dark' }}
        reducedMotion={settings.reducedMotion}
        dim={0.65}
      />

      <Screen>
        <Header title="Settings" onBack={() => navigation.goBack()} />

        <Body contentStyle={{ maxWidth: measure, alignSelf: 'center', width: '100%' }}>
          <Section label="Text">
            <Panel tone="sunken">
              <Type variant="caption" tone="faint" style={styles.rowLabel}>
                Reveal speed
              </Type>
              <View style={styles.chips}>
                {SPEEDS.map((speed) => (
                  <Chip
                    key={speed.id}
                    label={speed.label}
                    selected={settings.textSpeed === speed.id}
                    onPress={() => update({ textSpeed: speed.id })}
                    testID={`speed-${speed.id}`}
                  />
                ))}
              </View>
              <Type variant="caption" tone="faint" style={styles.hint}>
                Tapping the text panel always finishes the line early, whatever this is set to.
              </Type>
            </Panel>
          </Section>

          <Section label="Sound">
            <Toggle
              label="Ambience"
              hint="Rain, distant traffic, the room tone of a city at one in the morning."
              value={settings.ambienceEnabled}
              onChange={(v) => update({ ambienceEnabled: v })}
              testID="toggle-ambience"
            />
            <Toggle
              label="Sound effects"
              hint="Page turns, the 00:13 sting, and the heartbeat in the opening."
              value={settings.effectsEnabled}
              onChange={(v) => update({ effectsEnabled: v })}
              testID="toggle-effects"
            />
            <Toggle
              label="Haptics"
              hint="A short pulse on choices and when the clock does what it does."
              value={settings.hapticsEnabled}
              onChange={(v) => update({ hapticsEnabled: v })}
              testID="toggle-haptics"
            />
          </Section>

          <Section label="Display">
            <Toggle
              label="Reduced motion"
              hint="Turns off rain, fog and the background drift. The colour of each scene is kept, so nothing in the story becomes unreadable."
              value={settings.reducedMotion}
              onChange={(v) => update({ reducedMotion: v })}
              testID="toggle-motion"
            />
          </Section>

          <Section label="Save">
            <Panel tone="sunken">
              {save ? (
                <>
                  <Type variant="body">{save.character.name}</Type>
                  <Type variant="caption" tone="faint" style={styles.hint}>
                    {save.state.chaptersDone.length} of 4 chapters finished ·{' '}
                    {save.state.diary.length} diary entries · last played{' '}
                    {new Date(save.updatedAt).toLocaleDateString()}
                  </Type>
                </>
              ) : (
                <Type variant="body" tone="muted">
                  No save yet.
                </Type>
              )}
            </Panel>

            {save ? (
              confirmingReset ? (
                <Panel style={styles.danger}>
                  <View style={styles.dangerHead}>
                    <AlertTriangle size={18} color={palette.danger} />
                    <Type variant="heading" tone="danger">
                      Delete everything?
                    </Type>
                  </View>
                  <Type variant="body" tone="muted" style={styles.hint}>
                    Your character, chapter progress, relationships and every diary entry will be
                    erased from this device. There is no cloud copy, because nothing is ever sent
                    anywhere. This cannot be undone.
                  </Type>
                  <View style={styles.dangerActions}>
                    <Button
                      label="Cancel"
                      onPress={() => setConfirmingReset(false)}
                      style={styles.dangerButton}
                    />
                    <Button
                      label="Delete"
                      tone="danger"
                      onPress={onReset}
                      busy={busy}
                      style={styles.dangerButton}
                      testID="confirm-reset"
                    />
                  </View>
                </Panel>
              ) : (
                <Button
                  label="Reset all progress"
                  tone="danger"
                  onPress={() => setConfirmingReset(true)}
                  icon={<Trash2 size={16} color={palette.danger} />}
                  testID="reset"
                />
              )
            ) : null}
          </Section>

          <Section label="Privacy">
            <Panel tone="sunken">
              <Type variant="body" tone="muted">
                This game collects nothing. There is no account, no login, no analytics, no
                advertising and no third-party code that reports anything anywhere.
              </Type>
              <Type variant="body" tone="muted" style={styles.hint}>
                Everything you do stays in a database file on this device. The release build ships
                without the internet permission, so it could not send your progress anywhere even
                if it wanted to.
              </Type>
            </Panel>
          </Section>

          <Type variant="caption" tone="faint" align="center" style={styles.version}>
            After Midnight: The City Remembers · v{APP_VERSION}
          </Type>
        </Body>
      </Screen>
    </View>
  );
}

/**
 * A custom switch.
 *
 * Not `<Switch>`: the platform control is Material on Android and would be the one piece of stock
 * chrome in an otherwise hand-drawn interface. The knob slides with a layout change rather than a
 * transform, so there is no animation to overshoot.
 */
function Toggle({
  label,
  hint,
  value,
  onChange,
  testID,
}: {
  label: string;
  hint: string;
  value: boolean;
  onChange: (value: boolean) => void;
  testID?: string;
}) {
  return (
    <Pressed
      onPress={() => onChange(!value)}
      haptic="selection"
      accessibilityRole="button"
      accessibilityState={{ selected: value }}
      accessibilityLabel={`${label}, ${value ? 'on' : 'off'}`}
      testID={testID}
    >
      <Panel tone="sunken" style={styles.toggle}>
        <View style={styles.toggleRow}>
          <View style={styles.toggleText}>
            <Type variant="body">{label}</Type>
          </View>
          <View style={[styles.track, value && styles.trackOn]}>
            <View style={[styles.knob, value && styles.knobOn]} />
          </View>
        </View>
        <Type variant="caption" tone="faint" style={styles.hint}>
          {hint}
        </Type>
      </Panel>
    </Pressed>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: palette.ink,
  },
  rowLabel: {
    marginBottom: spacing.sm,
  },
  chips: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
  hint: {
    marginTop: spacing.sm,
  },
  toggle: {
    marginBottom: spacing.sm,
  },
  toggleRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  toggleText: {
    flex: 1,
  },
  track: {
    width: 46,
    height: 26,
    borderRadius: radius.pill,
    backgroundColor: palette.night,
    borderWidth: 1,
    borderColor: palette.fog,
    padding: 2,
    justifyContent: 'center',
  },
  trackOn: {
    backgroundColor: palette.plumGlow,
    borderColor: palette.plum,
  },
  knob: {
    width: 18,
    height: 18,
    borderRadius: 9,
    backgroundColor: palette.haze,
    alignSelf: 'flex-start',
  },
  knobOn: {
    alignSelf: 'flex-end',
    backgroundColor: palette.plumBright,
  },
  danger: {
    marginTop: spacing.sm,
    borderColor: palette.danger,
  },
  dangerHead: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  dangerActions: {
    flexDirection: 'row',
    gap: spacing.md,
    marginTop: spacing.lg,
  },
  dangerButton: {
    flex: 1,
  },
  version: {
    marginTop: spacing.xxl,
  },
});
