/**
 * Character creator.
 *
 * Not 3D, per the brief — a layered SVG portrait that updates as the player taps. Every control
 * writes into one `Appearance` object, and that object is what the story screen renders for the
 * rest of the game, so what you build here is literally what you see later.
 *
 * Reachable in two modes: `new` starts a fresh game on save, `edit` changes the look of an
 * existing one without touching progress.
 */

import { useCallback, useMemo, useState } from 'react';
import { ScrollView, StyleSheet, TextInput, View } from 'react-native';
import Animated from 'react-native-reanimated';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { Check, Shuffle } from 'lucide-react-native';

import { palette, radius, spacing } from '../theme';
import { Backdrop } from '../components/scene/Backdrop';
import { Portrait } from '../components/scene/Portrait';
import { Button, Pressed } from '../components/Buttons';
import { Body, Header, Panel, Screen, Section } from '../components/Layout';
import { Type } from '../components/Typography';
import { useEntrance } from '../hooks/useEntrance';
import { useResponsive } from '../hooks/useResponsive';
import { useGame } from '../app/GameProvider';
import { useSettings } from '../app/SettingsProvider';
import {
  ACCESSORIES,
  DEFAULT_APPEARANCE,
  EYE_COLORS,
  GENDERS,
  HAIR_COLORS,
  HAIR_STYLES,
  NAME_MAX_LENGTH,
  OUTFITS,
  SKIN_TONES,
  sanitizeName,
  type Option,
} from '../content/appearance';
import type { Appearance, Gender } from '../types/game';
import type { RootStackParamList } from '../navigation/types';

type Props = NativeStackScreenProps<RootStackParamList, 'Creator'>;

/** Deterministic-free random pick — used only by the shuffle button, where variety is the point. */
function pick<T>(list: readonly T[]): T {
  return list[Math.floor(Math.random() * list.length)];
}

export function CreatorScreen({ navigation, route }: Props) {
  const mode = route.params?.mode ?? 'new';
  const { save, startNewGame, updateCharacter } = useGame();
  const { settings } = useSettings();
  const { portrait, measure } = useResponsive();

  const [name, setName] = useState(mode === 'edit' ? (save?.character.name ?? '') : '');
  const [appearance, setAppearance] = useState<Appearance>(
    mode === 'edit' && save ? save.character.appearance : DEFAULT_APPEARANCE,
  );
  const [busy, setBusy] = useState(false);

  const entrance = useEntrance(0, 12);

  const set = useCallback(<K extends keyof Appearance>(key: K, value: Appearance[K]) => {
    setAppearance((current) => ({ ...current, [key]: value }));
  }, []);

  const shuffle = useCallback(() => {
    setAppearance({
      gender: pick(GENDERS).id,
      skinTone: pick(SKIN_TONES).id,
      hairStyle: pick(HAIR_STYLES).id,
      hairColor: pick(HAIR_COLORS).id,
      eyeColor: pick(EYE_COLORS).id,
      outfit: pick(OUTFITS).id,
      accessory: pick(ACCESSORIES).id,
    });
  }, []);

  const onConfirm = useCallback(async () => {
    setBusy(true);
    const character = { name: sanitizeName(name), appearance };
    try {
      if (mode === 'edit' && save) {
        await updateCharacter(character);
        navigation.goBack();
      } else {
        await startNewGame(character);
        // Replace rather than push: after starting a game, backing up into the creator would
        // offer to start another one over the top of it.
        navigation.replace('Story', { chapter: 'ch1' });
      }
    } finally {
      setBusy(false);
    }
  }, [appearance, mode, name, navigation, save, startNewGame, updateCharacter]);

  const previewName = useMemo(() => sanitizeName(name), [name]);

  return (
    <View style={styles.root}>
      <Backdrop
        scene={{ location: 'apartment', weather: 'clear', light: 'lamplit' }}
        reducedMotion={settings.reducedMotion}
        dim={0.55}
      />

      <Screen>
        <Header
          title={mode === 'edit' ? 'Change your look' : 'Who are you?'}
          subtitle={mode === 'edit' ? 'Progress is kept' : 'You will not remember choosing this'}
          onBack={() => navigation.goBack()}
          right={
            <Pressed onPress={shuffle} accessibilityLabel="Randomise appearance" testID="shuffle">
              <Shuffle size={18} color={palette.textMuted} />
            </Pressed>
          }
        />

        <Body contentStyle={{ maxWidth: measure, alignSelf: 'center', width: '100%' }}>
          <Animated.View style={[styles.preview, entrance]}>
            <Portrait appearance={appearance} mood="neutral" size={portrait} />
            <Type variant="title" align="center" style={styles.previewName}>
              {previewName}
            </Type>
          </Animated.View>

          <Panel tone="sunken" style={styles.namePanel}>
            <Type variant="label" tone="faint" caps>
              Name
            </Type>
            <TextInput
              value={name}
              onChangeText={setName}
              placeholder="Nameless"
              placeholderTextColor={palette.textFaint}
              style={styles.input}
              maxLength={NAME_MAX_LENGTH}
              autoCorrect={false}
              autoCapitalize="words"
              returnKeyType="done"
              testID="name-input"
              accessibilityLabel="Your name"
            />
            <Type variant="caption" tone="faint">
              Leave it empty and the city will call you Nameless.
            </Type>
          </Panel>

          <Section label="Gender">
            <View style={styles.row}>
              {GENDERS.map((option) => (
                <Pressed
                  key={option.id}
                  onPress={() => set('gender', option.id as Gender)}
                  haptic="selection"
                  accessibilityRole="radio"
                  accessibilityState={{ selected: appearance.gender === option.id }}
                  accessibilityLabel={option.label}
                  style={[
                    styles.textOption,
                    appearance.gender === option.id && styles.textOptionSelected,
                  ]}
                >
                  <Type
                    variant="caption"
                    tone={appearance.gender === option.id ? 'plum' : 'muted'}
                  >
                    {option.label}
                  </Type>
                </Pressed>
              ))}
            </View>
          </Section>

          <SwatchRow
            label="Skin tone"
            options={SKIN_TONES}
            value={appearance.skinTone}
            onSelect={(id) => set('skinTone', id)}
          />
          <ShapeRow
            label="Hairstyle"
            options={HAIR_STYLES}
            value={appearance.hairStyle}
            onSelect={(id) => set('hairStyle', id)}
          />
          <SwatchRow
            label="Hair colour"
            options={HAIR_COLORS}
            value={appearance.hairColor}
            onSelect={(id) => set('hairColor', id)}
          />
          <SwatchRow
            label="Eye colour"
            options={EYE_COLORS}
            value={appearance.eyeColor}
            onSelect={(id) => set('eyeColor', id)}
          />
          <ShapeRow
            label="Outfit"
            options={OUTFITS}
            value={appearance.outfit}
            onSelect={(id) => set('outfit', id)}
          />
          <ShapeRow
            label="Accessory"
            options={ACCESSORIES}
            value={appearance.accessory}
            onSelect={(id) => set('accessory', id)}
          />

          <Button
            label={mode === 'edit' ? 'Save changes' : 'Wake up'}
            tone="primary"
            onPress={onConfirm}
            busy={busy}
            icon={<Check size={17} color={palette.text} />}
            style={styles.confirm}
            testID="creator-confirm"
          />
          {mode === 'new' && save ? (
            <Type variant="caption" tone="faint" align="center" style={styles.warning}>
              Starting a new story replaces your current save.
            </Type>
          ) : null}
        </Body>
      </Screen>
    </View>
  );
}

/* ------------------------------------------------------------------ *
 * Option rows
 * ------------------------------------------------------------------ */

/** Colour choices, shown as the colour itself rather than its name. */
function SwatchRow({
  label,
  options,
  value,
  onSelect,
}: {
  label: string;
  options: Option[];
  value: string;
  onSelect: (id: string) => void;
}) {
  return (
    <Section label={label}>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.row}>
        {options.map((option) => (
          <Pressed
            key={option.id}
            onPress={() => onSelect(option.id)}
            haptic="selection"
            accessibilityRole="radio"
            accessibilityState={{ selected: value === option.id }}
            accessibilityLabel={option.label}
            style={[styles.swatch, value === option.id && styles.swatchSelected]}
          >
            <View style={[styles.swatchFill, { backgroundColor: option.swatch ?? palette.fog }]} />
          </Pressed>
        ))}
      </ScrollView>
    </Section>
  );
}

/** Shape choices, which need their name because the shape is not visible in a chip. */
function ShapeRow({
  label,
  options,
  value,
  onSelect,
}: {
  label: string;
  options: Option[];
  value: string;
  onSelect: (id: string) => void;
}) {
  return (
    <Section label={label}>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.row}>
        {options.map((option) => (
          <Pressed
            key={option.id}
            onPress={() => onSelect(option.id)}
            haptic="selection"
            accessibilityRole="radio"
            accessibilityState={{ selected: value === option.id }}
            accessibilityLabel={option.label}
            style={[styles.textOption, value === option.id && styles.textOptionSelected]}
          >
            {option.swatch ? (
              <View style={[styles.dot, { backgroundColor: option.swatch }]} />
            ) : null}
            <Type variant="caption" tone={value === option.id ? 'plum' : 'muted'}>
              {option.label}
            </Type>
          </Pressed>
        ))}
      </ScrollView>
    </Section>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: palette.ink,
  },
  preview: {
    alignItems: 'center',
    paddingVertical: spacing.lg,
  },
  previewName: {
    marginTop: spacing.sm,
  },
  namePanel: {
    marginTop: spacing.md,
    gap: spacing.sm,
  },
  input: {
    color: palette.text,
    fontSize: 20,
    fontWeight: '600',
    borderBottomWidth: 1,
    borderBottomColor: palette.fog,
    paddingVertical: spacing.sm,
  },
  row: {
    flexDirection: 'row',
    gap: spacing.sm,
    paddingRight: spacing.lg,
  },
  swatch: {
    width: 44,
    height: 44,
    borderRadius: radius.pill,
    borderWidth: 2,
    borderColor: 'transparent',
    alignItems: 'center',
    justifyContent: 'center',
  },
  swatchSelected: {
    borderColor: palette.plumBright,
  },
  swatchFill: {
    width: 34,
    height: 34,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: palette.fog,
  },
  textOption: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: palette.fog,
    backgroundColor: palette.slate,
  },
  textOptionSelected: {
    borderColor: palette.plum,
    backgroundColor: palette.plumGlow,
  },
  dot: {
    width: 10,
    height: 10,
    borderRadius: 5,
  },
  confirm: {
    marginTop: spacing.xxl,
  },
  warning: {
    marginTop: spacing.md,
  },
});
