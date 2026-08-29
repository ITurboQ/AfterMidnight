/**
 * The diary.
 *
 * The brief's search-and-filter requirement and its "meaningful interaction" mechanic, in one
 * screen. Everything the player has found is here — memories, items, people, places, phrases and
 * the decisions they took — searchable by text, filterable by type, chapter and character, and
 * sortable five ways.
 *
 * The querying itself lives in `domain/diary.ts` so it is tested against fixed data; this screen
 * only chooses the query and renders the result.
 */

import React, { useCallback, useMemo, useState } from 'react';
import { ScrollView, StyleSheet, TextInput, View } from 'react-native';
import Animated from 'react-native-reanimated';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import {
  ArrowUpDown,
  BookOpen,
  Filter,
  Search,
  X,
} from 'lucide-react-native';

import { palette, radius, spacing } from '../theme';
import { Backdrop } from '../components/scene/Backdrop';
import { Chip, Pressed } from '../components/Buttons';
import { Body, Header, Panel, Screen } from '../components/Layout';
import { EmptyState } from '../components/StateViews';
import { Type } from '../components/Typography';
import { useEntrance } from '../hooks/useEntrance';
import { useResponsive } from '../hooks/useResponsive';
import { useGame } from '../app/GameProvider';
import { useSettings } from '../app/SettingsProvider';
import {
  collectEntries,
  countByType,
  DIARY_TYPE_LABEL,
  queryDiary,
  type DiarySort,
} from '../domain/diary';
import { DIARY_ENTRIES, DIARY_TOTAL } from '../content/diary';
import { LOCATIONS, NPCS, NPC_ORDER } from '../content/cast';
import { CHAPTER_ORDER, getChapter } from '../content/chapters';
import type { ChapterId, DiaryType, NpcId } from '../types/story';
import type { RootStackParamList } from '../navigation/types';

type Props = NativeStackScreenProps<RootStackParamList, 'Diary'>;

const TYPES: DiaryType[] = ['memory', 'item', 'person', 'place', 'phrase', 'decision'];

const SORTS: { id: DiarySort; label: string }[] = [
  { id: 'newest', label: 'Newest' },
  { id: 'oldest', label: 'Oldest' },
  { id: 'chapter', label: 'Chapter' },
  { id: 'title', label: 'Title' },
  { id: 'type', label: 'Type' },
];

export function DiaryScreen({ navigation }: Props) {
  const { save } = useGame();
  const { settings } = useSettings();
  const { measure } = useResponsive();

  const [search, setSearch] = useState('');
  const [types, setTypes] = useState<DiaryType[]>([]);
  const [chapters, setChapters] = useState<ChapterId[]>([]);
  const [npcs, setNpcs] = useState<NpcId[]>([]);
  const [sort, setSort] = useState<DiarySort>('newest');
  const [filtersOpen, setFiltersOpen] = useState(false);

  const collected = useMemo(
    () => collectEntries(save?.state.diary ?? [], DIARY_ENTRIES),
    [save?.state.diary],
  );

  const results = useMemo(
    () => queryDiary(collected, { search, types, chapters, npcs, sort }),
    [collected, search, types, chapters, npcs, sort],
  );

  const counts = useMemo(() => countByType(collected), [collected]);

  const toggle = useCallback(<T,>(list: T[], value: T, set: (next: T[]) => void) => {
    set(list.includes(value) ? list.filter((v) => v !== value) : [...list, value]);
  }, []);

  const clearFilters = useCallback(() => {
    setTypes([]);
    setChapters([]);
    setNpcs([]);
    setSearch('');
  }, []);

  const activeFilters = types.length + chapters.length + npcs.length;

  return (
    <View style={styles.root}>
      <Backdrop
        scene={{ location: 'library', weather: 'clear', light: 'lamplit' }}
        reducedMotion={settings.reducedMotion}
        dim={0.62}
      />

      <Screen>
        <Header
          title="Diary"
          subtitle={`${collected.length} of ${DIARY_TOTAL} found`}
          onBack={() => navigation.goBack()}
          right={
            <Pressed
              onPress={() => setFiltersOpen((open) => !open)}
              accessibilityLabel={filtersOpen ? 'Hide filters' : 'Show filters'}
              testID="diary-filter-toggle"
            >
              <View style={styles.filterButton}>
                <Filter size={18} color={activeFilters > 0 ? palette.plumBright : palette.textMuted} />
                {activeFilters > 0 ? (
                  <View style={styles.filterBadge}>
                    <Type variant="caption" tone="plum">
                      {activeFilters}
                    </Type>
                  </View>
                ) : null}
              </View>
            </Pressed>
          }
        />

        {/* Search */}
        <View style={styles.searchRow}>
          <Search size={16} color={palette.textFaint} />
          <TextInput
            value={search}
            onChangeText={setSearch}
            placeholder="Search everything you have written down"
            placeholderTextColor={palette.textFaint}
            style={styles.searchInput}
            autoCorrect={false}
            returnKeyType="search"
            testID="diary-search"
            accessibilityLabel="Search the diary"
          />
          {search.length > 0 ? (
            <Pressed onPress={() => setSearch('')} accessibilityLabel="Clear search">
              <X size={16} color={palette.textFaint} />
            </Pressed>
          ) : null}
        </View>

        {/* Sort is always visible; filters fold away because there are three rows of them. */}
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.chipRow}
          style={styles.chipScroll}
        >
          <View style={styles.sortLabel}>
            <ArrowUpDown size={13} color={palette.textFaint} />
          </View>
          {SORTS.map((option) => (
            <Chip
              key={option.id}
              label={option.label}
              selected={sort === option.id}
              onPress={() => setSort(option.id)}
              testID={`sort-${option.id}`}
            />
          ))}
        </ScrollView>

        {filtersOpen ? (
          <View style={styles.filters}>
            <FilterRow label="Type">
              {TYPES.map((type) => (
                <Chip
                  key={type}
                  label={DIARY_TYPE_LABEL[type]}
                  count={counts[type]}
                  selected={types.includes(type)}
                  onPress={() => toggle(types, type, setTypes)}
                  testID={`type-${type}`}
                />
              ))}
            </FilterRow>

            <FilterRow label="Chapter">
              {CHAPTER_ORDER.map((id) => (
                <Chip
                  key={id}
                  label={`${getChapter(id).index}. ${getChapter(id).title}`}
                  selected={chapters.includes(id)}
                  onPress={() => toggle(chapters, id, setChapters)}
                  testID={`chapter-${id}`}
                />
              ))}
            </FilterRow>

            <FilterRow label="Character">
              {NPC_ORDER.map((id) => (
                <Chip
                  key={id}
                  label={NPCS[id].name.split(' ')[0]}
                  selected={npcs.includes(id)}
                  onPress={() => toggle(npcs, id, setNpcs)}
                  testID={`npc-${id}`}
                />
              ))}
            </FilterRow>

            {activeFilters > 0 || search ? (
              <Pressed onPress={clearFilters} accessibilityLabel="Clear all filters">
                <Type variant="caption" tone="plum" style={styles.clear}>
                  Clear all
                </Type>
              </Pressed>
            ) : null}
          </View>
        ) : null}

        {/* Results */}
        {collected.length === 0 ? (
          <EmptyState
            icon={<BookOpen size={40} color={palette.plum} />}
            title="Nothing written down yet"
            body="You woke up an hour ago with nothing. Play through a scene and the things worth keeping will collect here."
            action={{ label: 'Back to the story', onPress: () => navigation.goBack() }}
          />
        ) : results.length === 0 ? (
          <EmptyState
            title="Nothing matches"
            body="No entry matches that search and those filters. Try widening one of them."
            action={{ label: 'Clear filters', onPress: clearFilters }}
          />
        ) : (
          <Body contentStyle={{ maxWidth: measure, alignSelf: 'center', width: '100%' }}>
            <Type variant="caption" tone="faint" style={styles.resultCount}>
              {results.length === collected.length
                ? `${results.length} entries`
                : `${results.length} of ${collected.length} entries`}
            </Type>
            {results.map(({ def }, index) => (
              <EntryCard key={def.id} index={index} entry={def} />
            ))}
          </Body>
        )}
      </Screen>
    </View>
  );
}

function FilterRow({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <View style={styles.filterRow}>
      <Type variant="caption" tone="faint" caps style={styles.filterLabel}>
        {label}
      </Type>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chipRow}>
        {children}
      </ScrollView>
    </View>
  );
}

function EntryCard({
  entry,
  index,
}: {
  entry: (typeof DIARY_ENTRIES)[string];
  index: number;
}) {
  const style = useEntrance(index, 8);
  const chapter = getChapter(entry.chapter);

  return (
    <Animated.View style={style}>
      <Panel style={styles.card}>
        <View style={styles.cardHead}>
          <Type variant="caption" tone="plum" caps>
            {DIARY_TYPE_LABEL[entry.type]}
          </Type>
          <Type variant="caption" tone="faint">
            Ch. {chapter.index}
          </Type>
        </View>
        <Type variant="heading" style={styles.cardTitle}>
          {entry.title}
        </Type>
        <Type variant="body" tone="muted" style={styles.cardBody}>
          {entry.body}
        </Type>
        {entry.npc || entry.location ? (
          <View style={styles.cardMeta}>
            {entry.npc ? (
              <Type variant="caption" tone="faint">
                {NPCS[entry.npc].name}
              </Type>
            ) : null}
            {entry.npc && entry.location ? (
              <Type variant="caption" tone="faint">
                ·
              </Type>
            ) : null}
            {entry.location ? (
              <Type variant="caption" tone="faint">
                {LOCATIONS[entry.location].name}
              </Type>
            ) : null}
          </View>
        ) : null}
      </Panel>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: palette.ink,
  },
  searchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: palette.fog,
    backgroundColor: palette.slate,
  },
  searchInput: {
    flex: 1,
    color: palette.text,
    fontSize: 15,
    paddingVertical: 4,
  },
  chipScroll: {
    flexGrow: 0,
    marginTop: spacing.md,
  },
  chipRow: {
    flexDirection: 'row',
    gap: spacing.sm,
    alignItems: 'center',
    paddingRight: spacing.lg,
  },
  sortLabel: {
    paddingRight: spacing.xs,
  },
  filters: {
    marginTop: spacing.md,
    gap: spacing.md,
    paddingBottom: spacing.sm,
    borderBottomWidth: 1,
    borderBottomColor: palette.fog,
  },
  filterRow: {
    gap: spacing.xs,
  },
  filterLabel: {
    marginBottom: 2,
  },
  filterButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  filterBadge: {
    minWidth: 16,
    height: 16,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: palette.plumGlow,
    paddingHorizontal: 4,
  },
  clear: {
    alignSelf: 'flex-start',
    paddingVertical: spacing.xs,
  },
  resultCount: {
    marginTop: spacing.md,
    marginBottom: spacing.sm,
  },
  card: {
    marginBottom: spacing.md,
  },
  cardHead: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  cardTitle: {
    marginTop: spacing.xs,
  },
  cardBody: {
    marginTop: spacing.sm,
  },
  cardMeta: {
    flexDirection: 'row',
    gap: spacing.xs,
    marginTop: spacing.md,
    paddingTop: spacing.sm,
    borderTopWidth: 1,
    borderTopColor: palette.fog,
  },
});
