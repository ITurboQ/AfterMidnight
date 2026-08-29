/**
 * Chapter select.
 *
 * Load-by-chapter, per the brief. Each card shows whether the chapter is finished, in progress,
 * available or still locked — and a locked card says exactly what it is waiting for rather than
 * simply refusing to open.
 */

import { useCallback, useMemo } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated from 'react-native-reanimated';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { Check, Lock, Play, RotateCcw } from 'lucide-react-native';

import { palette, radius, spacing } from '../theme';
import { Backdrop } from '../components/scene/Backdrop';
import { Pressed } from '../components/Buttons';
import { Body, Header, Panel, Screen } from '../components/Layout';
import { EmptyState } from '../components/StateViews';
import { Type } from '../components/Typography';
import { useEntrance } from '../hooks/useEntrance';
import { useResponsive } from '../hooks/useResponsive';
import { useGame } from '../app/GameProvider';
import { useSettings } from '../app/SettingsProvider';
import { isChapterAvailable } from '../domain/engine';
import { ALL_CHAPTERS } from '../content/chapters';
import type { Chapter } from '../types/story';
import type { RootStackParamList } from '../navigation/types';

type Props = NativeStackScreenProps<RootStackParamList, 'Chapters'>;

export function ChaptersScreen({ navigation }: Props) {
  const { save } = useGame();
  const { settings } = useSettings();
  const { measure } = useResponsive();

  const state = save?.state;

  const start = useCallback(
    (chapter: Chapter, resume: boolean) => {
      navigation.navigate('Story', {
        chapter: chapter.id,
        resumeNode: resume ? save?.position?.node : undefined,
      });
    },
    [navigation, save?.position?.node],
  );

  const completed = useMemo(() => state?.chaptersDone ?? [], [state]);

  return (
    <View style={styles.root}>
      <Backdrop
        scene={{ location: 'centralSquare', weather: 'fog', light: 'lamplit', detail: 'clockTower' }}
        reducedMotion={settings.reducedMotion}
        dim={0.58}
      />

      <Screen>
        <Header
          title="Chapters"
          subtitle={`${completed.length} of ${ALL_CHAPTERS.length} finished`}
          onBack={() => navigation.goBack()}
        />

        {!state ? (
          <EmptyState
            title="No story yet"
            body="Create a character and chapter one will open on a wet street with no explanation."
            action={{ label: 'Begin', onPress: () => navigation.navigate('Creator', { mode: 'new' }) }}
          />
        ) : (
          <Body contentStyle={{ maxWidth: measure, alignSelf: 'center', width: '100%' }}>
            {ALL_CHAPTERS.map((chapter, index) => {
              const done = completed.includes(chapter.id);
              const available = isChapterAvailable(chapter, state);
              const inProgress = save?.position?.chapter === chapter.id;

              return (
                <ChapterCard
                  key={chapter.id}
                  chapter={chapter}
                  index={index}
                  done={done}
                  available={available}
                  inProgress={inProgress}
                  onPress={() => start(chapter, inProgress)}
                />
              );
            })}

            <Type variant="caption" tone="faint" align="center" style={styles.footer}>
              Chapters load one at a time. Your place is kept inside each one, not just between them.
            </Type>
          </Body>
        )}
      </Screen>
    </View>
  );
}

function ChapterCard({
  chapter,
  index,
  done,
  available,
  inProgress,
  onPress,
}: {
  chapter: Chapter;
  index: number;
  done: boolean;
  available: boolean;
  inProgress: boolean;
  onPress: () => void;
}) {
  const style = useEntrance(index, 10);

  const status = done
    ? { label: 'Finished', tone: 'plum' as const }
    : inProgress
      ? { label: 'In progress', tone: 'amber' as const }
      : available
        ? { label: 'Ready', tone: 'muted' as const }
        : { label: `Finish chapter ${chapter.index - 1} first`, tone: 'faint' as const };

  return (
    <Animated.View style={style}>
      <Pressed
        onPress={available ? onPress : undefined}
        disabled={!available}
        accessibilityLabel={`Chapter ${chapter.index}, ${chapter.title}, ${status.label}`}
        testID={`chapter-card-${chapter.id}`}
      >
        <Panel
          style={[styles.card, !available && styles.cardLocked]}
          tone={inProgress ? 'accent' : 'default'}
        >
          <View style={styles.cardHead}>
            <View style={styles.number}>
              <Type variant="caption" tone={available ? 'plum' : 'faint'}>
                {chapter.index}
              </Type>
            </View>
            <View style={styles.cardText}>
              <Type variant="heading" tone={available ? 'primary' : 'faint'}>
                {chapter.title}
              </Type>
              <Type variant="caption" tone={status.tone}>
                {status.label}
              </Type>
            </View>
            <View style={styles.icon}>
              {done ? (
                <Check size={18} color={palette.plumBright} />
              ) : !available ? (
                <Lock size={16} color={palette.textFaint} />
              ) : inProgress ? (
                <RotateCcw size={17} color={palette.amber} />
              ) : (
                <Play size={17} color={palette.textMuted} />
              )}
            </View>
          </View>

          <Type variant="body" tone={available ? 'muted' : 'faint'} style={styles.blurb}>
            {chapter.subtitle}
          </Type>
        </Panel>
      </Pressed>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: palette.ink,
  },
  card: {
    marginTop: spacing.md,
  },
  cardLocked: {
    opacity: 0.55,
  },
  cardHead: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  number: {
    width: 30,
    height: 30,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: palette.fog,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cardText: {
    flex: 1,
    gap: 2,
  },
  icon: {
    width: 24,
    alignItems: 'flex-end',
  },
  blurb: {
    marginTop: spacing.md,
  },
  footer: {
    marginTop: spacing.xl,
  },
});
