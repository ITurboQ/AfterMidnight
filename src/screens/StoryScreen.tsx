/**
 * The story screen — the game.
 *
 * Loads a chapter behind the styled loading state, then walks it: backdrop, portrait, prose with
 * a typewriter reveal, and a choice panel when the node calls for one. Every node advance writes
 * the save, which is what makes Continue resume mid-scene rather than at a chapter boundary.
 *
 * The cold open is handled here too: chapter one opens on black with the heartbeat under it and
 * focuses in, per the brief.
 */

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { BookOpen, ChevronRight, Lock } from 'lucide-react-native';

import { palette, radius, spacing } from '../theme';
import { Backdrop } from '../components/scene/Backdrop';
import { CityClock } from '../components/scene/CityClock';
import { NpcPortrait, Portrait } from '../components/scene/Portrait';
import { Pressed } from '../components/Buttons';
import { Panel, Screen } from '../components/Layout';
import { LoadingState } from '../components/StateViews';
import { Type } from '../components/Typography';
import { useResponsive } from '../hooks/useResponsive';
import { useAudio } from '../app/AudioProvider';
import { useGame } from '../app/GameProvider';
import { useSettings } from '../app/SettingsProvider';
import { advance, enterNode, resolveOptions, type EngineEvent } from '../domain/engine';
import { interpolate, paragraphs } from '../domain/text';
import { useTypewriter } from '../hooks/useTypewriter';
import { loadChapter } from '../content/chapters';
import { NPCS } from '../content/cast';
import { DIARY_ENTRIES } from '../content/diary';
import type { Chapter, SceneRef, StoryNode } from '../types/story';
import type { GameState } from '../types/game';
import type { RootStackParamList } from '../navigation/types';

type Props = NativeStackScreenProps<RootStackParamList, 'Story'>;

/** How long the cold open holds on black before the street resolves. */
const COLD_OPEN_MS = 2600;

export function StoryScreen({ navigation, route }: Props) {
  const { chapter: chapterId, resumeNode } = route.params;
  const { save, persist, logChoice } = useGame();
  const { settings } = useSettings();
  const { play } = useAudio();
  const { portrait, measure } = useResponsive();

  const [chapter, setChapter] = useState<Chapter | null>(null);
  const [node, setNode] = useState<StoryNode | null>(null);
  const [scene, setScene] = useState<SceneRef | null>(null);
  const [state, setState] = useState<GameState | null>(null);
  const [finished, setFinished] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  // The cold open runs only for a genuinely fresh chapter one, never on resume — replaying the
  // blackout every time someone continues would be an obstacle, not an atmosphere.
  const [coldOpen, setColdOpen] = useState(chapterId === 'ch1' && !resumeNode);
  const scrollRef = useRef<ScrollView>(null);

  /* ---------------------------------------------------------------- *
   * Chapter loading
   * ---------------------------------------------------------------- */

  useEffect(() => {
    let cancelled = false;

    (async () => {
      const loaded = await loadChapter(chapterId);
      if (cancelled) return;

      const startState = save?.state;
      if (!startState) {
        // No character yet — nothing to play. Reachable only by navigating here directly, but
        // without this the screen would sit on its loading state forever rather than saying so.
        navigation.replace('Menu');
        return;
      }

      // Resuming re-enters the stored node, carrying the scene that was in force when the save
      // was written. Passing null instead would leave the backdrop black until the story reached
      // a node that happened to set one of its own.
      const resumeScene = resumeNode ? (save?.position?.scene ?? null) : null;
      const step = enterNode(loaded, resumeNode ?? loaded.entry, startState, resumeScene);
      setChapter(loaded);
      setNode(step.node);
      setScene(step.scene);
      setState(step.state);
      setFinished(step.finished);
      void persist(
        step.state,
        step.node ? { chapter: chapterId, node: step.node.id, scene: step.scene } : null,
      );
    })();

    return () => {
      cancelled = true;
    };
    // `save` is deliberately not a dependency: this must run once per chapter, and re-running it
    // on every save write would restart the chapter under the player.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [chapterId, resumeNode]);

  /* ---------------------------------------------------------------- *
   * Cold open
   * ---------------------------------------------------------------- */

  const blackout = useSharedValue(coldOpen ? 1 : 0);

  useEffect(() => {
    if (!coldOpen) return;
    play('heartbeat');
    // Slow reveal, matching the brief's "brightens/focuses from blur".
    blackout.value = withTiming(0, {
      duration: COLD_OPEN_MS,
      easing: Easing.inOut(Easing.ease),
    });
    const timer = setTimeout(() => setColdOpen(false), COLD_OPEN_MS);
    return () => clearTimeout(timer);
  }, [coldOpen, blackout, play]);

  const blackoutStyle = useAnimatedStyle(() => ({ opacity: blackout.value }));

  /* ---------------------------------------------------------------- *
   * Text
   * ---------------------------------------------------------------- */

  const rawText = useMemo(() => {
    if (!node) return '';
    if (node.type === 'choice') return node.prompt ?? '';
    if (node.type === 'jump') return '';
    return node.text;
  }, [node]);

  const text = useMemo(
    () => interpolate(rawText, save?.character ?? null),
    [rawText, save?.character],
  );

  const { shown, complete, skip } = useTypewriter(text, settings.textSpeed);

  // Any new node scrolls back to the top: a long passage followed by a short one would otherwise
  // leave the player looking at empty space where the previous text ended.
  useEffect(() => {
    scrollRef.current?.scrollTo({ y: 0, animated: false });
  }, [node?.id]);

  /* ---------------------------------------------------------------- *
   * Advancing
   * ---------------------------------------------------------------- */

  /** Surfaces engine events the player should notice. */
  const announce = useCallback(
    (events: EngineEvent[]) => {
      for (const event of events) {
        if (event.kind === 'diary') {
          const entry = DIARY_ENTRIES[event.entry];
          if (entry) setToast(`Diary — ${entry.title}`);
        }
        if (event.kind === 'anomaly') {
          play('anomaly');
        }
      }
    },
    [play],
  );

  const step = useCallback(
    (optionId?: string, optionLabel?: string) => {
      if (!chapter || !node || !state) return;

      // A tap during the reveal completes the line instead of skipping it — losing a sentence to
      // an impatient tap is the classic visual-novel annoyance.
      if (!complete && !optionId) {
        skip();
        return;
      }

      const result = advance(chapter, node, state, optionId, scene);
      announce(result.events);
      play(optionId ? 'tap' : 'page');

      if (optionId && optionLabel) {
        void logChoice({ chapter: chapter.id, node: node.id, option: optionId, label: optionLabel });
      }

      // Reaching an `end` node is what marks a chapter complete. That is recorded here rather
      // than as an effect in the content, so a chapter cannot be marked finished by any route
      // other than actually reaching its ending.
      const nextState = result.finished
        ? {
            ...result.state,
            chaptersDone: result.state.chaptersDone.includes(chapter.id)
              ? result.state.chaptersDone
              : [...result.state.chaptersDone, chapter.id],
          }
        : result.state;

      setNode(result.node);
      setScene(result.scene);
      setState(nextState);
      setFinished(result.finished);

      void persist(
        nextState,
        result.finished || !result.node
          ? null
          : { chapter: chapter.id, node: result.node.id, scene: result.scene },
      );
    },
    [announce, chapter, complete, logChoice, node, persist, play, scene, skip, state],
  );

  /**
   * Tapping the prose panel.
   *
   * On a narration or dialogue node this reveals the rest of the line, then advances. On a choice
   * node it only ever reveals: the options are the sole way forward, so an accidental tap must
   * not pick one. Without the reveal case here, a choice prompt could not be hurried at all and
   * the player had to sit through it at whatever speed they had set.
   */
  const onPanelPress = useCallback(() => {
    if (!complete) {
      skip();
      return;
    }
    if (node?.type === 'choice') return;
    step();
  }, [complete, node, skip, step]);

  // The diary toast clears itself; it is an acknowledgement, not a notification.
  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(null), 2200);
    return () => clearTimeout(timer);
  }, [toast]);

  /* ---------------------------------------------------------------- *
   * Render
   * ---------------------------------------------------------------- */

  if (!chapter || !node || !state) {
    return (
      <View style={styles.root}>
        <Backdrop scene={scene} reducedMotion={settings.reducedMotion} dim={0.5} />
        <LoadingState message="Loading the chapter..." />
      </View>
    );
  }

  const speaker = node.type === 'dialogue' ? node.speaker : null;
  const speakerName =
    speaker === 'player'
      ? (save?.character.name ?? 'You')
      : speaker && speaker !== 'narrator' && speaker !== 'city'
        ? NPCS[speaker]?.name
        : null;

  const options = node.type === 'choice' ? resolveOptions(node, state) : [];

  return (
    <View style={styles.root}>
      <Backdrop
        scene={scene}
        reducedMotion={settings.reducedMotion}
        dim={node.type === 'choice' ? 0.5 : 0.35}
      />

      <Screen padded={false}>
        {/* Chapter bar */}
        <View style={styles.topBar}>
          <Pressed
            onPress={() => navigation.navigate('Menu')}
            accessibilityLabel="Back to menu"
            style={styles.topButton}
            testID="story-menu"
          >
            <Type variant="caption" tone="faint">
              Chapter {chapter.index}
            </Type>
          </Pressed>
          <View style={styles.topRight}>
            <Pressed
              onPress={() => navigation.navigate('Diary')}
              accessibilityLabel="Open diary"
              style={styles.topButton}
              testID="story-diary"
            >
              <BookOpen size={16} color={palette.textMuted} />
            </Pressed>
            <CityClock minute={state.clock} compact />
          </View>
        </View>

        {/* Portrait */}
        <View style={styles.stage} pointerEvents="none">
          {speaker && speaker !== 'narrator' && speaker !== 'city' ? (
            speaker === 'player' ? (
              save?.character ? (
                <Portrait
                  appearance={save.character.appearance}
                  mood={node.type === 'dialogue' ? (node.mood ?? 'neutral') : 'neutral'}
                  size={portrait}
                />
              ) : null
            ) : (
              <NpcPortrait
                npc={speaker}
                mood={node.type === 'dialogue' ? (node.mood ?? 'neutral') : 'neutral'}
                size={portrait}
              />
            )
          ) : null}
        </View>

        {/* Prose + choices */}
        <View style={[styles.panelWrap, { maxWidth: measure }]}>
          {toast ? (
            <Animated.View style={styles.toast}>
              <Type variant="caption" tone="plum">
                {toast}
              </Type>
            </Animated.View>
          ) : null}

          <Pressed
            onPress={onPanelPress}
            haptic="none"
            accessibilityLabel={complete ? 'Continue' : 'Reveal the rest of the line'}
            testID="story-advance"
          >
            <Panel style={styles.prose}>
              {speakerName ? (
                <Type variant="label" tone="amber" caps style={styles.speaker}>
                  {speakerName}
                </Type>
              ) : null}

              <ScrollView
                ref={scrollRef}
                style={styles.proseScroll}
                showsVerticalScrollIndicator={false}
              >
                {paragraphs(shown).map((paragraph, index) => (
                  <Type key={index} variant="prose" style={index > 0 ? styles.paragraph : undefined}>
                    {paragraph}
                  </Type>
                ))}
                {finished ? (
                  <Type variant="caption" tone="plum" style={styles.endMark} caps>
                    End of chapter {chapter.index}
                  </Type>
                ) : null}
              </ScrollView>

              {node.type !== 'choice' && !finished ? (
                <View style={styles.advanceHint}>
                  <Type variant="caption" tone="faint">
                    {complete ? 'Tap to continue' : 'Tap to reveal'}
                  </Type>
                  <ChevronRight size={14} color={palette.textFaint} />
                </View>
              ) : null}
            </Panel>
          </Pressed>

          {node.type === 'choice' && complete ? (
            <View style={styles.choices} testID="story-choices">
              {options.map(({ option, available }) => (
                <Pressed
                  key={option.id}
                  onPress={available ? () => step(option.id, option.label) : undefined}
                  disabled={!available}
                  accessibilityLabel={
                    available ? option.label : `${option.label}, locked. ${option.lockedHint ?? ''}`
                  }
                  style={[styles.choice, !available && styles.choiceLocked]}
                  testID={`choice-${option.id}`}
                >
                  <View style={styles.choiceRow}>
                    {!available ? <Lock size={14} color={palette.textFaint} /> : null}
                    <Type
                      variant="body"
                      tone={available ? 'primary' : 'faint'}
                      style={styles.choiceLabel}
                    >
                      {interpolate(option.label, save?.character ?? null)}
                    </Type>
                  </View>
                  {!available && option.lockedHint ? (
                    <Type variant="caption" tone="faint" style={styles.lockedHint}>
                      {option.lockedHint}
                    </Type>
                  ) : null}
                </Pressed>
              ))}
            </View>
          ) : null}

          {finished ? (
            <View style={styles.choices}>
              <Pressed
                onPress={() => navigation.navigate('Chapters')}
                style={styles.choice}
                accessibilityLabel="Back to chapters"
                testID="story-finish"
              >
                <Type variant="body">Continue</Type>
              </Pressed>
            </View>
          ) : null}
        </View>
      </Screen>

      {/* The cold open sits above everything and fades away once. */}
      {coldOpen ? (
        <Animated.View style={[styles.blackout, blackoutStyle]} pointerEvents="none">
          <Type variant="caption" tone="faint" align="center">
            After Midnight
          </Type>
        </Animated.View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: palette.ink,
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.sm,
  },
  topRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  topButton: {
    paddingVertical: spacing.xs,
    paddingHorizontal: spacing.sm,
  },
  stage: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'flex-end',
    paddingBottom: spacing.sm,
  },
  panelWrap: {
    width: '100%',
    alignSelf: 'center',
    paddingHorizontal: spacing.lg,
    paddingBottom: spacing.lg,
  },
  prose: {
    backgroundColor: palette.scrim,
    borderColor: palette.fog,
    minHeight: 150,
  },
  proseScroll: {
    maxHeight: 220,
  },
  speaker: {
    marginBottom: spacing.sm,
  },
  paragraph: {
    marginTop: spacing.md,
  },
  endMark: {
    marginTop: spacing.lg,
  },
  advanceHint: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-end',
    gap: 2,
    marginTop: spacing.md,
  },
  choices: {
    marginTop: spacing.md,
    gap: spacing.sm,
  },
  choice: {
    borderWidth: 1,
    borderColor: palette.fog,
    borderRadius: radius.md,
    backgroundColor: palette.scrim,
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.lg,
  },
  choiceLocked: {
    borderColor: palette.haze,
    opacity: 0.7,
  },
  choiceRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  choiceLabel: {
    flex: 1,
  },
  lockedHint: {
    marginTop: spacing.xs,
    fontStyle: 'italic',
  },
  toast: {
    alignSelf: 'center',
    marginBottom: spacing.sm,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: palette.plum,
    backgroundColor: palette.plumGlow,
  },
  blackout: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: palette.ink,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
