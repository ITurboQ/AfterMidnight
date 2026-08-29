/**
 * Characters and relationships.
 *
 * Shows only the people the player has actually met — an NPC the story has not introduced would
 * be a spoiler, so the empty state here is a real state, not a fallback. Each card carries the
 * two relationship axes as meters and a label derived from both.
 */

import { useCallback, useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated from 'react-native-reanimated';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { UserPlus } from 'lucide-react-native';

import { palette, radius, spacing } from '../theme';
import { Backdrop } from '../components/scene/Backdrop';
import { NpcPortrait, Portrait } from '../components/scene/Portrait';
import { Pressed } from '../components/Buttons';
import { Body, Header, Panel, Screen } from '../components/Layout';
import { EmptyState } from '../components/StateViews';
import { Type } from '../components/Typography';
import { useEntrance } from '../hooks/useEntrance';
import { useResponsive } from '../hooks/useResponsive';
import { useGame } from '../app/GameProvider';
import { useSettings } from '../app/SettingsProvider';
import { relationshipFraction, relationshipLabel } from '../domain/state';
import { NPCS, NPC_ORDER } from '../content/cast';
import { DIARY_ENTRIES } from '../content/diary';
import type { NpcId } from '../types/story';
import type { RootStackParamList } from '../navigation/types';

type Props = NativeStackScreenProps<RootStackParamList, 'Characters'>;

export function CharactersScreen({ navigation }: Props) {
  const { save } = useGame();
  const { settings } = useSettings();
  const { measure, portrait } = useResponsive();
  const [expanded, setExpanded] = useState<NpcId | null>(null);

  const met = useMemo(() => save?.state.met ?? [], [save?.state.met]);
  const known = useMemo(() => NPC_ORDER.filter((id) => met.includes(id)), [met]);

  const toggle = useCallback((id: NpcId) => {
    setExpanded((current) => (current === id ? null : id));
  }, []);

  return (
    <View style={styles.root}>
      <Backdrop
        scene={{ location: 'cafe', weather: 'rain', light: 'lamplit' }}
        reducedMotion={settings.reducedMotion}
        dim={0.6}
      />

      <Screen>
        <Header
          title="Characters"
          subtitle={known.length > 0 ? `${known.length} met` : 'Nobody yet'}
          onBack={() => navigation.goBack()}
        />

        {!save ? (
          <EmptyState
            icon={<UserPlus size={40} color={palette.plum} />}
            title="No story yet"
            body="Start a story and the people you meet on the street will appear here, along with how they are coming to feel about you."
            action={{ label: 'Begin', onPress: () => navigation.navigate('Creator', { mode: 'new' }) }}
          />
        ) : known.length === 0 ? (
          <EmptyState
            icon={<UserPlus size={40} color={palette.plum} />}
            title="You have not met anyone"
            body="It is past midnight and the street is empty. Keep reading — somebody is already waiting for you under an awning."
            action={{ label: 'Back to the story', onPress: () => navigation.goBack() }}
          />
        ) : (
          <Body contentStyle={{ maxWidth: measure, alignSelf: 'center', width: '100%' }}>
            {/* The player themselves, so the creator's output is visible outside the story. */}
            <Panel style={styles.selfCard}>
              <View style={styles.selfRow}>
                <Portrait appearance={save.character.appearance} size={portrait * 0.5} />
                <View style={styles.selfText}>
                  <Type variant="caption" tone="faint" caps>
                    You
                  </Type>
                  <Type variant="title">{save.character.name}</Type>
                  <Pressed
                    onPress={() => navigation.navigate('Creator', { mode: 'edit' })}
                    accessibilityLabel="Change your look"
                    testID="edit-look"
                  >
                    <Type variant="caption" tone="plum" style={styles.editLink}>
                      Change your look
                    </Type>
                  </Pressed>
                </View>
              </View>
            </Panel>

            {known.map((id, index) => (
              <NpcCard
                key={id}
                id={id}
                index={index}
                trust={save.state.trust[id] ?? 0}
                warmth={save.state.warmth[id] ?? 0}
                diary={save.state.diary}
                expanded={expanded === id}
                onToggle={() => toggle(id)}
              />
            ))}
          </Body>
        )}
      </Screen>
    </View>
  );
}

function NpcCard({
  id,
  index,
  trust,
  warmth,
  diary,
  expanded,
  onToggle,
}: {
  id: NpcId;
  index: number;
  trust: number;
  warmth: number;
  diary: string[];
  expanded: boolean;
  onToggle: () => void;
}) {
  const style = useEntrance(index + 1, 10);
  const npc = NPCS[id];

  // Entries about this character, so the card doubles as their file.
  const entries = useMemo(
    () => diary.map((entryId) => DIARY_ENTRIES[entryId]).filter((e) => e?.npc === id),
    [diary, id],
  );

  return (
    <Animated.View style={style}>
      <Pressed
        onPress={onToggle}
        accessibilityLabel={`${npc.name}, ${relationshipLabel(trust, warmth)}`}
        accessibilityState={{ selected: expanded }}
        testID={`npc-card-${id}`}
      >
        <Panel style={styles.card} tone={expanded ? 'accent' : 'default'}>
          <View style={styles.cardHead}>
            <NpcPortrait npc={id} size={72} mood={expanded ? 'warm' : 'neutral'} />
            <View style={styles.cardText}>
              <Type variant="heading">{npc.name}</Type>
              <Type variant="caption" tone="faint">
                {npc.role}
              </Type>
              <Type variant="caption" tone="plum" style={styles.status}>
                {relationshipLabel(trust, warmth)}
              </Type>
            </View>
          </View>

          <Meter label="Trust" value={trust} />
          <Meter label="Warmth" value={warmth} />

          {expanded ? (
            <View style={styles.expanded}>
              <Type variant="body" tone="muted">
                {npc.bio}
              </Type>
              {entries.length > 0 ? (
                <View style={styles.entries}>
                  <Type variant="label" tone="faint" caps>
                    In your diary
                  </Type>
                  {entries.map((entry) => (
                    <Type key={entry.id} variant="caption" tone="muted" style={styles.entry}>
                      {entry.title}
                    </Type>
                  ))}
                </View>
              ) : null}
            </View>
          ) : (
            <Type variant="caption" tone="faint" style={styles.more}>
              Tap for more
            </Type>
          )}
        </Panel>
      </Pressed>
    </Animated.View>
  );
}

/**
 * A relationship meter.
 *
 * Fills from the left across the full signed range, so a negative value is visibly *below* the
 * midpoint rather than merely a short bar. The zero mark makes that readable at a glance.
 */
function Meter({ label, value }: { label: string; value: number }) {
  const fraction = relationshipFraction(value);
  const negative = value < 0;

  return (
    <View style={styles.meterRow}>
      <Type variant="caption" tone="faint" style={styles.meterLabel}>
        {label}
      </Type>
      <View style={styles.meterTrack}>
        <View style={styles.meterZero} />
        <View
          style={[
            styles.meterFill,
            { width: `${fraction * 100}%`, backgroundColor: negative ? palette.danger : palette.plum },
          ]}
        />
      </View>
      <Type variant="caption" tone={negative ? 'danger' : 'muted'} style={styles.meterValue}>
        {value > 0 ? `+${value}` : value}
      </Type>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: palette.ink,
  },
  selfCard: {
    marginTop: spacing.md,
    marginBottom: spacing.lg,
  },
  selfRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.lg,
  },
  selfText: {
    flex: 1,
    gap: 2,
  },
  editLink: {
    marginTop: spacing.sm,
  },
  card: {
    marginBottom: spacing.md,
  },
  cardHead: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    marginBottom: spacing.md,
  },
  cardText: {
    flex: 1,
    gap: 2,
  },
  status: {
    marginTop: spacing.xs,
  },
  meterRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    marginTop: spacing.sm,
  },
  meterLabel: {
    width: 54,
  },
  meterTrack: {
    flex: 1,
    height: 6,
    borderRadius: radius.pill,
    backgroundColor: palette.night,
    overflow: 'hidden',
    justifyContent: 'center',
  },
  meterZero: {
    position: 'absolute',
    left: '33.3%',
    width: 1,
    height: 6,
    backgroundColor: palette.haze,
  },
  meterFill: {
    height: 6,
    borderRadius: radius.pill,
  },
  meterValue: {
    width: 28,
    textAlign: 'right',
    fontVariant: ['tabular-nums'],
  },
  expanded: {
    marginTop: spacing.lg,
    paddingTop: spacing.md,
    borderTopWidth: 1,
    borderTopColor: palette.fog,
    gap: spacing.md,
  },
  entries: {
    gap: spacing.xs,
  },
  entry: {
    paddingLeft: spacing.sm,
  },
  more: {
    marginTop: spacing.md,
    textAlign: 'right',
  },
});
