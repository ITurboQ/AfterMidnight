/**
 * The SQLite implementation of the repositories.
 *
 * All the SQL in the app lives in this file. The screens see only the interfaces in `index.ts`,
 * so the day the FastAPI backend becomes real, this file gets a sibling and nothing else moves.
 *
 * Loading is deliberately forgiving: anything unreadable is repaired by `reconcileState` and
 * reported through `diagnose()` rather than thrown, because a player whose save went bad should
 * be offered a recovery, not a crash.
 */

import { DEFAULT_SETTINGS, type SaveGame, type Settings, type TextSpeed } from '../../types/game';
import type { ChapterId, NpcId, SceneRef } from '../../types/story';
import { NPC_IDS, reconcileState } from '../../domain/state';
import { reconcileAppearance, sanitizeName } from '../../content/appearance';
import type { SqlDriver, SqlValue } from '../driver';
import { migrate, verifySchema, wipe } from '../schema';
import type {
  ChoiceLogRepository,
  Repositories,
  SaveRepository,
  SettingsRepository,
} from './index';

const SAVE_ID = 1;

/** Reads a stored scene blob, tolerating anything that is not valid JSON. */
function parseScene(raw: string | null): SceneRef | null {
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as SceneRef;
    return parsed && typeof parsed.location === 'string' ? parsed : null;
  } catch {
    return null;
  }
}

/* ------------------------------------------------------------------ *
 * Settings
 * ------------------------------------------------------------------ */

const SETTINGS_KEYS = [
  'ambienceEnabled',
  'effectsEnabled',
  'hapticsEnabled',
  'textSpeed',
  'reducedMotion',
] as const;

const TEXT_SPEEDS: TextSpeed[] = ['slow', 'normal', 'fast', 'instant'];

function createSettingsRepository(driver: SqlDriver): SettingsRepository {
  return {
    async load() {
      const rows = driver.all<{ key: string; value: string }>('SELECT key, value FROM settings;');
      const stored = new Map(rows.map((r) => [r.key, r.value]));
      const settings: Settings = { ...DEFAULT_SETTINGS };

      for (const key of SETTINGS_KEYS) {
        const raw = stored.get(key);
        if (raw === undefined) continue;
        if (key === 'textSpeed') {
          // An unrecognised speed falls back to the default rather than making the typewriter
          // run at NaN milliseconds per character, which renders as an empty screen.
          if (TEXT_SPEEDS.includes(raw as TextSpeed)) settings.textSpeed = raw as TextSpeed;
        } else {
          settings[key] = raw === '1';
        }
      }
      return settings;
    },

    async save(settings) {
      driver.transaction(() => {
        for (const key of SETTINGS_KEYS) {
          const value = key === 'textSpeed' ? settings.textSpeed : settings[key] ? '1' : '0';
          driver.run(
            `INSERT INTO settings (key, value) VALUES (?, ?)
             ON CONFLICT(key) DO UPDATE SET value = excluded.value;`,
            [key, value],
          );
        }
      });
    },
  };
}

/* ------------------------------------------------------------------ *
 * Saves
 * ------------------------------------------------------------------ */

interface SaveRow {
  name: string;
  appearance: string;
  chapter: string | null;
  node: string | null;
  scene: string | null;
  clock: number;
  updated_at: number;
}

function createSaveRepository(driver: SqlDriver): SaveRepository {
  return {
    async exists() {
      const row = driver.get<{ n: number }>('SELECT COUNT(*) AS n FROM save_slot;');
      return (row?.n ?? 0) > 0;
    },

    async load() {
      const row = driver.get<SaveRow>('SELECT * FROM save_slot WHERE id = ?;', [SAVE_ID]);
      if (!row) return null;

      const flagRows = driver.all<{ flag: string; value: number }>('SELECT * FROM flags;');
      const relRows = driver.all<{ npc: string; trust: number; warmth: number; met: number }>(
        'SELECT * FROM relationships;',
      );
      const diaryRows = driver.all<{ entry_id: string }>(
        'SELECT entry_id FROM diary_entries ORDER BY found_order ASC;',
      );
      const chapterRows = driver.all<{ chapter: string }>(
        'SELECT chapter FROM chapter_progress WHERE completed = 1;',
      );
      const locationRows = driver.all<{ location: string }>('SELECT location FROM locations;');

      const flags: Record<string, boolean> = {};
      for (const r of flagRows) flags[r.flag] = r.value === 1;

      const trust = {} as Record<NpcId, number>;
      const warmth = {} as Record<NpcId, number>;
      const met: NpcId[] = [];
      for (const npc of NPC_IDS) {
        const found = relRows.find((r) => r.npc === npc);
        trust[npc] = found?.trust ?? 0;
        warmth[npc] = found?.warmth ?? 0;
        if (found?.met === 1) met.push(npc);
      }

      // Everything above came out of a database that a previous build wrote, so it is treated as
      // untrusted input and run through the same reconciler as a corrupted file.
      const { state } = reconcileState({
        flags,
        trust,
        warmth,
        met,
        diary: diaryRows.map((r) => r.entry_id),
        locations: locationRows.map((r) => r.location),
        chaptersDone: chapterRows.map((r) => r.chapter),
        clock: row.clock,
      });

      let appearance: unknown = null;
      try {
        appearance = JSON.parse(row.appearance);
      } catch {
        // A malformed appearance blob is recoverable — the reconciler hands back the default
        // look, and the player keeps their progress rather than losing the save to a JSON error.
        appearance = null;
      }

      const save: SaveGame = {
        character: {
          name: sanitizeName(row.name),
          appearance: reconcileAppearance(appearance),
        },
        state,
        position:
          row.chapter && row.node
            ? {
                chapter: row.chapter as ChapterId,
                node: row.node,
                // A scene that will not parse is not worth losing the save over; the story screen
                // simply starts with no backdrop until the next node sets one.
                scene: parseScene(row.scene),
              }
            : null,
        updatedAt: row.updated_at,
      };
      return save;
    },

    async save(save) {
      const { character, state, position } = save;
      const updatedAt = save.updatedAt || Date.now();

      driver.transaction(() => {
        driver.run(
          `INSERT INTO save_slot (id, name, appearance, chapter, node, scene, clock, updated_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?)
           ON CONFLICT(id) DO UPDATE SET
             name = excluded.name,
             appearance = excluded.appearance,
             chapter = excluded.chapter,
             node = excluded.node,
             scene = excluded.scene,
             clock = excluded.clock,
             updated_at = excluded.updated_at;`,
          [
            SAVE_ID,
            character.name,
            JSON.stringify(character.appearance),
            position?.chapter ?? null,
            position?.node ?? null,
            position?.scene ? JSON.stringify(position.scene) : null,
            state.clock,
            updatedAt,
          ],
        );

        // Flags are replaced wholesale rather than diffed. The set is small, the write happens
        // once per node, and a diff would risk leaving a flag set that the engine has cleared.
        driver.run('DELETE FROM flags;');
        for (const [flag, value] of Object.entries(state.flags)) {
          driver.run('INSERT INTO flags (flag, value) VALUES (?, ?);', [flag, value ? 1 : 0]);
        }

        for (const npc of NPC_IDS) {
          driver.run(
            `INSERT INTO relationships (npc, trust, warmth, met) VALUES (?, ?, ?, ?)
             ON CONFLICT(npc) DO UPDATE SET
               trust = excluded.trust, warmth = excluded.warmth, met = excluded.met;`,
            [npc, state.trust[npc] ?? 0, state.warmth[npc] ?? 0, state.met.includes(npc) ? 1 : 0],
          );
        }

        driver.run('DELETE FROM diary_entries;');
        state.diary.forEach((entryId, index) => {
          driver.run('INSERT INTO diary_entries (entry_id, found_order) VALUES (?, ?);', [
            entryId,
            index,
          ]);
        });

        driver.run('DELETE FROM locations;');
        for (const location of state.locations) {
          driver.run('INSERT INTO locations (location) VALUES (?);', [location]);
        }

        for (const chapter of state.chaptersDone) {
          driver.run(
            `INSERT INTO chapter_progress (chapter, completed, completed_at) VALUES (?, 1, ?)
             ON CONFLICT(chapter) DO UPDATE SET completed = 1;`,
            [chapter, updatedAt],
          );
        }
      });
    },

    async clear() {
      wipe(driver);
    },
  };
}

/* ------------------------------------------------------------------ *
 * Choice log
 * ------------------------------------------------------------------ */

function createChoiceLogRepository(driver: SqlDriver): ChoiceLogRepository {
  return {
    async append(choice) {
      driver.run(
        `INSERT INTO choice_log (chapter, node, option, label, taken_at) VALUES (?, ?, ?, ?, ?);`,
        [choice.chapter, choice.node, choice.option, choice.label, choice.takenAt],
      );
    },

    async list(chapter) {
      const params: SqlValue[] = [];
      let sql = 'SELECT chapter, node, option, label, taken_at FROM choice_log';
      if (chapter) {
        sql += ' WHERE chapter = ?';
        params.push(chapter);
      }
      sql += ' ORDER BY id DESC;';

      return driver
        .all<{ chapter: string; node: string; option: string; label: string; taken_at: number }>(
          sql,
          params,
        )
        .map((r) => ({
          chapter: r.chapter as ChapterId,
          node: r.node,
          option: r.option,
          label: r.label,
          takenAt: r.taken_at,
        }));
    },

    async clear() {
      driver.run('DELETE FROM choice_log;');
    },
  };
}

/* ------------------------------------------------------------------ *
 * Assembly
 * ------------------------------------------------------------------ */

/**
 * Builds the repository set over a driver, running migrations first.
 *
 * Takes the driver rather than opening one, so the tests hand it sql.js and the app hands it
 * expo-sqlite. That single parameter is what makes the whole data layer testable off-device.
 */
export function createSqliteRepositories(driver: SqlDriver): Repositories {
  migrate(driver);

  const saves = createSaveRepository(driver);
  const settings = createSettingsRepository(driver);
  const choices = createChoiceLogRepository(driver);

  return {
    saves,
    settings,
    choices,

    async diagnose() {
      const problems: string[] = [];

      const schema = verifySchema(driver);
      if (!schema.ok) {
        problems.push(`Missing tables: ${schema.missing.join(', ')}`);
        // Nothing else is worth checking against a schema that is not there.
        return { ok: false, problems };
      }

      try {
        const row = driver.get<SaveRow>('SELECT * FROM save_slot WHERE id = ?;', [SAVE_ID]);
        if (row) {
          try {
            JSON.parse(row.appearance);
          } catch {
            problems.push('The saved character appearance could not be read.');
          }
          if (row.chapter && !row.node) {
            problems.push('The save points at a chapter but not at a scene within it.');
          }
        }
      } catch (error) {
        problems.push(`The save could not be read: ${(error as Error).message}`);
      }

      return { ok: problems.length === 0, problems };
    },

    async rebuild() {
      // Drop and recreate rather than DELETE: a rebuild is reached only when the schema itself is
      // suspect, and deleting rows from a table that may not exist is not a recovery.
      driver.transaction(() => {
        for (const table of [
          'settings',
          'save_slot',
          'flags',
          'relationships',
          'diary_entries',
          'chapter_progress',
          'locations',
          'choice_log',
        ]) {
          driver.run(`DROP TABLE IF EXISTS ${table};`);
        }
        driver.run('PRAGMA user_version = 0;');
      });
      migrate(driver);
    },
  };
}
