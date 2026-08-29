/**
 * Main menu.
 *
 * First launch lands here directly — no account, no onboarding, no splash tap-through. The
 * backdrop is the street the game opens on, so the menu is already inside the fiction before the
 * player has pressed anything.
 */

import { useCallback, useEffect, useMemo } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated from 'react-native-reanimated';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { BookOpen, Play, RotateCcw, Settings as SettingsIcon, Users } from 'lucide-react-native';

import { palette, spacing } from '../theme';
import { Backdrop } from '../components/scene/Backdrop';
import { Button, Pressed } from '../components/Buttons';
import { Screen } from '../components/Layout';
import { LoadingState } from '../components/StateViews';
import { TitleMark, Type } from '../components/Typography';
import { useEntrance, useFadeIn } from '../hooks/useEntrance';
import { useResponsive } from '../hooks/useResponsive';
import { useAudio } from '../app/AudioProvider';
import { useGame } from '../app/GameProvider';
import { useSettings } from '../app/SettingsProvider';
import { getChapter } from '../content/chapters';
import { DIARY_TOTAL } from '../content/diary';
import type { RootStackParamList } from '../navigation/types';

type Props = NativeStackScreenProps<RootStackParamList, 'Menu'>;

export function MenuScreen({ navigation }: Props) {
  const { save, hasSave, canContinue, status } = useGame();
  const { settings } = useSettings();
  const { startAmbience } = useAudio();
  const { measure } = useResponsive();

  const title = useEntrance(0, 14);
  const actions = useEntrance(1, 10);
  const slogan = useFadeIn(1200, 500);

  // The bed starts here and keeps running through the whole app; the story screen never has to
  // restart it, so moving between menu and chapter is seamless rather than a cut in the audio.
  useEffect(() => {
    startAmbience();
  }, [startAmbience]);

  const continueLabel = useMemo(() => {
    if (!canContinue || !save?.position) return null;
    const chapter = getChapter(save.position.chapter);
    return `Chapter ${chapter.index} — ${chapter.title}`;
  }, [canContinue, save]);

  const onContinue = useCallback(() => {
    if (!save?.position) return;
    navigation.navigate('Story', {
      chapter: save.position.chapter,
      resumeNode: save.position.node,
    });
  }, [navigation, save]);

  const onNewStory = useCallback(() => {
    navigation.navigate('Creator', { mode: 'new' });
  }, [navigation]);

  if (status === 'loading') {
    return (
      <View style={styles.root}>
        <Backdrop
          scene={{ location: 'nightStreet', weather: 'rain', light: 'lamplit' }}
          reducedMotion={settings.reducedMotion}
          dim={0.4}
        />
        <LoadingState message="Opening the street..." />
      </View>
    );
  }

  return (
    <View style={styles.root}>
      <Backdrop
        scene={{ location: 'nightStreet', weather: 'rain', light: 'lamplit', detail: 'busShelter' }}
        reducedMotion={settings.reducedMotion}
        dim={0.42}
      />

      <Screen>
        <View style={[styles.content, { maxWidth: measure }]}>
          <Animated.View style={[styles.titleBlock, title]}>
            <TitleMark align="left" />
            <Animated.View style={slogan}>
              <Type variant="body" tone="muted" style={styles.slogan}>
                Some cities don&apos;t want to be found.
              </Type>
            </Animated.View>
          </Animated.View>

          <Animated.View style={[styles.actions, actions]}>
            {continueLabel ? (
              <Pressed
                onPress={onContinue}
                style={styles.continueCard}
                accessibilityLabel={`Continue, ${continueLabel}`}
                testID="menu-continue"
              >
                <View style={styles.continueRow}>
                  <Play size={18} color={palette.plumBright} />
                  <View style={styles.continueText}>
                    <Type variant="heading">Continue</Type>
                    <Type variant="caption" tone="faint">
                      {continueLabel}
                    </Type>
                  </View>
                </View>
              </Pressed>
            ) : null}

            <Button
              label={hasSave ? 'New story' : 'Begin'}
              tone={continueLabel ? 'secondary' : 'primary'}
              onPress={onNewStory}
              icon={
                hasSave ? (
                  <RotateCcw size={17} color={palette.textMuted} />
                ) : (
                  <Play size={17} color={palette.text} />
                )
              }
              testID="menu-new"
            />

            {hasSave ? (
              <Button
                label="Chapters"
                onPress={() => navigation.navigate('Chapters')}
                icon={<BookOpen size={17} color={palette.textMuted} />}
                testID="menu-chapters"
              />
            ) : null}

            <View style={styles.pair}>
              <Button
                label="Characters"
                onPress={() => navigation.navigate('Characters')}
                icon={<Users size={17} color={palette.textMuted} />}
                style={styles.pairItem}
                testID="menu-characters"
              />
              <Button
                label="Diary"
                onPress={() => navigation.navigate('Diary')}
                icon={<BookOpen size={17} color={palette.textMuted} />}
                style={styles.pairItem}
                testID="menu-diary"
              />
            </View>

            <Button
              label="Settings"
              tone="ghost"
              onPress={() => navigation.navigate('Settings')}
              icon={<SettingsIcon size={17} color={palette.textMuted} />}
              testID="menu-settings"
            />
          </Animated.View>

          <Type variant="caption" tone="faint" style={styles.footer}>
            {save
              ? `${save.state.diary.length} of ${DIARY_TOTAL} entries recovered`
              : 'Chapter Zero — four chapters, offline, no account'}
          </Type>
        </View>
      </Screen>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: palette.ink,
  },
  content: {
    flex: 1,
    justifyContent: 'flex-end',
    paddingBottom: spacing.xl,
    width: '100%',
    alignSelf: 'center',
  },
  titleBlock: {
    marginBottom: spacing.xxxl,
  },
  slogan: {
    marginTop: spacing.md,
    fontStyle: 'italic',
  },
  actions: {
    gap: spacing.md,
  },
  continueCard: {
    borderWidth: 1,
    borderColor: palette.plum,
    borderRadius: 12,
    backgroundColor: palette.slate,
    paddingVertical: spacing.md + 2,
    paddingHorizontal: spacing.lg,
  },
  continueRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  continueText: {
    flex: 1,
  },
  pair: {
    flexDirection: 'row',
    gap: spacing.md,
  },
  pairItem: {
    flex: 1,
  },
  footer: {
    marginTop: spacing.xl,
    textAlign: 'center',
  },
});
