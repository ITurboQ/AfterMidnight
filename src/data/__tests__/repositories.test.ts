/**
 * The data layer, against real SQLite.
 *
 * The round-trip tests are the important ones: a save that comes back different from how it went
 * in is the single most damaging bug this app could ship, because it destroys hours of a player's
 * progress silently and there is no server-side copy to restore from.
 */

import { createMemoryDriver, type MemoryDriver } from './memoryDriver';
import { createSqliteRepositories } from '../repositories/sqlite';
import { currentVersion, migrate, SCHEMA_VERSION, verifySchema } from '../schema';
import { createInitialState } from '../../domain/state';
import { DEFAULT_APPEARANCE, DEFAULT_NAME } from '../../content/appearance';
import type { Repositories } from '../repositories';
import type { SaveGame } from '../../types/game';

let driver: MemoryDriver;
let repos: Repositories;

beforeEach(async () => {
  driver = await createMemoryDriver();
  repos = createSqliteRepositories(driver);
});

afterEach(() => {
  driver.close();
});

const sampleSave = (): SaveGame => ({
  character: {
    name: 'Wren',
    appearance: { ...DEFAULT_APPEARANCE, hairColor: '#7C6394', outfit: 'raincoat' },
  },
  state: {
    ...createInitialState(),
    flags: { has_ticket: true, told_margo_truth: false },
    trust: { ellis: 5, margo: 2, ruth: -1 },
    warmth: { ellis: 3, margo: 4, ruth: 0 },
    diary: ['d_waking', 'd_ticket', 'd_ellis'],
    met: ['ellis', 'margo'],
    locations: ['nightStreet', 'cafe'],
    clock: 13,
    chaptersDone: ['ch1'],
  },
  position: {
    chapter: 'ch2',
    node: 'c2_cup',
    scene: { location: 'cafe', weather: 'rain', light: 'lamplit' },
  },
  updatedAt: 1_700_000_000_000,
});

describe('migrations', () => {
  it('brings a fresh database to the current version', () => {
    expect(currentVersion(driver)).toBe(SCHEMA_VERSION);
    expect(verifySchema(driver).ok).toBe(true);
  });

  it('is idempotent', () => {
    const before = currentVersion(driver);
    migrate(driver);
    migrate(driver);
    expect(currentVersion(driver)).toBe(before);
    expect(verifySchema(driver).ok).toBe(true);
  });

  it('upgrades a v1 database in place without losing the save', async () => {
    // Rebuild the v1 shape: the launch schema had no `scene` column on save_slot.
    driver.run('DROP TABLE save_slot;');
    driver.run(`CREATE TABLE save_slot (
       id INTEGER PRIMARY KEY CHECK (id = 1),
       name TEXT NOT NULL,
       appearance TEXT NOT NULL,
       chapter TEXT,
       node TEXT,
       clock INTEGER NOT NULL DEFAULT 0,
       updated_at INTEGER NOT NULL
     );`);
    driver.run(
      `INSERT INTO save_slot (id, name, appearance, chapter, node, clock, updated_at)
       VALUES (1, 'Wren', '{}', 'ch2', 'c2_cup', 13, 1700000000000);`,
    );
    driver.run('PRAGMA user_version = 1;');

    migrate(driver);

    expect(currentVersion(driver)).toBe(SCHEMA_VERSION);
    const loaded = await createSqliteRepositories(driver).saves.load();
    // The pre-existing save is intact, and simply has no scene recorded yet.
    expect(loaded!.character.name).toBe('Wren');
    expect(loaded!.position?.node).toBe('c2_cup');
    expect(loaded!.position?.scene).toBeNull();
  });

  it('reports a missing table rather than failing at the first query', () => {
    driver.run('DROP TABLE diary_entries;');
    const result = verifySchema(driver);
    expect(result.ok).toBe(false);
    expect(result.missing).toContain('diary_entries');
  });
});

describe('saves', () => {
  it('reports no save before one is written', async () => {
    expect(await repos.saves.exists()).toBe(false);
    expect(await repos.saves.load()).toBeNull();
  });

  it('round-trips a save exactly', async () => {
    const original = sampleSave();
    await repos.saves.save(original);

    const loaded = await repos.saves.load();
    expect(loaded).not.toBeNull();
    expect(loaded!.character).toEqual(original.character);
    expect(loaded!.position).toEqual(original.position);
    expect(loaded!.updatedAt).toBe(original.updatedAt);
    expect(loaded!.state.flags).toEqual(original.state.flags);
    expect(loaded!.state.trust).toEqual(original.state.trust);
    expect(loaded!.state.warmth).toEqual(original.state.warmth);
    expect(loaded!.state.clock).toBe(13);
    expect(loaded!.state.chaptersDone).toEqual(['ch1']);
  });

  it('preserves diary discovery order across a round trip', async () => {
    const save = sampleSave();
    save.state.diary = ['d_ellis', 'd_waking', 'd_ticket'];
    await repos.saves.save(save);

    const loaded = await repos.saves.load();
    // Not sorted, not insertion-ordered by id — the order the player found them in.
    expect(loaded!.state.diary).toEqual(['d_ellis', 'd_waking', 'd_ticket']);
  });

  it('overwrites rather than accumulating on repeated saves', async () => {
    await repos.saves.save(sampleSave());
    const second = sampleSave();
    second.state.diary = ['d_key'];
    second.state.flags = { has_key: true };
    second.position = { chapter: 'ch3', node: 'c3_open', scene: null };
    await repos.saves.save(second);

    const loaded = await repos.saves.load();
    expect(loaded!.state.diary).toEqual(['d_key']);
    expect(loaded!.state.flags).toEqual({ has_key: true });
    expect(loaded!.position).toEqual({ chapter: 'ch3', node: 'c3_open', scene: null });

    const rows = driver.all<{ n: number }>('SELECT COUNT(*) AS n FROM save_slot;');
    expect(rows[0].n).toBe(1);
  });

  it('round-trips the scene, so Continue does not resume onto a black backdrop', async () => {
    await repos.saves.save(sampleSave());
    const loaded = await repos.saves.load();
    expect(loaded!.position?.scene).toEqual({
      location: 'cafe',
      weather: 'rain',
      light: 'lamplit',
    });
  });

  it('treats an unreadable scene as no scene rather than losing the save', async () => {
    await repos.saves.save(sampleSave());
    driver.run('UPDATE save_slot SET scene = ? WHERE id = 1;', ['{not json']);

    const loaded = await repos.saves.load();
    expect(loaded).not.toBeNull();
    expect(loaded!.position?.scene).toBeNull();
    expect(loaded!.position?.node).toBe('c2_cup');
  });

  it('stores a null position for a save with no chapter in progress', async () => {
    const save = sampleSave();
    save.position = null;
    await repos.saves.save(save);
    expect((await repos.saves.load())!.position).toBeNull();
  });

  it('clears everything on reset', async () => {
    await repos.saves.save(sampleSave());
    await repos.saves.clear();
    expect(await repos.saves.exists()).toBe(false);
    expect(await repos.saves.load()).toBeNull();
    expect(driver.all('SELECT * FROM flags;')).toEqual([]);
    expect(driver.all('SELECT * FROM diary_entries;')).toEqual([]);
  });

  it('recovers a save whose appearance blob is unreadable', async () => {
    await repos.saves.save(sampleSave());
    driver.run('UPDATE save_slot SET appearance = ? WHERE id = 1;', ['{not json']);

    const loaded = await repos.saves.load();
    // Progress survives; only the look falls back to the default.
    expect(loaded).not.toBeNull();
    expect(loaded!.character.appearance).toEqual(DEFAULT_APPEARANCE);
    expect(loaded!.state.diary).toHaveLength(3);
  });

  it('replaces an empty stored name with the default rather than rendering a blank', async () => {
    const save = sampleSave();
    await repos.saves.save(save);
    driver.run('UPDATE save_slot SET name = ? WHERE id = 1;', ['   ']);

    const loaded = await repos.saves.load();
    expect(loaded!.character.name).toBe(DEFAULT_NAME);
  });

  it('clamps relationship values that were written out of range', async () => {
    await repos.saves.save(sampleSave());
    driver.run('UPDATE relationships SET trust = 9999 WHERE npc = ?;', ['ellis']);

    const loaded = await repos.saves.load();
    expect(loaded!.state.trust.ellis).toBe(10);
  });

  it('rolls a failed save back rather than leaving a half-written one', async () => {
    await repos.saves.save(sampleSave());

    const broken = sampleSave();
    broken.state.diary = ['d_key'];
    // A duplicate primary key inside the transaction: the write must fail whole.
    const original = driver.run.bind(driver);
    let calls = 0;
    driver.run = (sql: string, params?: Parameters<typeof original>[1]) => {
      calls += 1;
      if (calls > 3 && sql.startsWith('INSERT INTO diary_entries')) {
        throw new Error('disk full');
      }
      return original(sql, params);
    };

    await expect(repos.saves.save(broken)).rejects.toThrow('disk full');
    driver.run = original;

    // The original save is intact — the failed write changed nothing.
    const loaded = await repos.saves.load();
    expect(loaded!.state.diary).toEqual(['d_waking', 'd_ticket', 'd_ellis']);
  });
});

describe('settings', () => {
  it('returns defaults before anything is stored', async () => {
    const settings = await repos.settings.load();
    expect(settings.textSpeed).toBe('normal');
    expect(settings.ambienceEnabled).toBe(true);
    expect(settings.reducedMotion).toBe(false);
  });

  it('round-trips every field', async () => {
    const stored = {
      ambienceEnabled: false,
      effectsEnabled: false,
      hapticsEnabled: true,
      textSpeed: 'fast' as const,
      reducedMotion: true,
    };
    await repos.settings.save(stored);
    expect(await repos.settings.load()).toEqual(stored);
  });

  it('updates in place instead of inserting duplicates', async () => {
    await repos.settings.save({ ...(await repos.settings.load()), textSpeed: 'slow' });
    await repos.settings.save({ ...(await repos.settings.load()), textSpeed: 'instant' });

    const rows = driver.all<{ n: number }>(
      "SELECT COUNT(*) AS n FROM settings WHERE key = 'textSpeed';",
    );
    expect(rows[0].n).toBe(1);
    expect((await repos.settings.load()).textSpeed).toBe('instant');
  });

  it('falls back to the default for an unrecognised text speed', async () => {
    driver.run("INSERT INTO settings (key, value) VALUES ('textSpeed', 'glacial');");
    expect((await repos.settings.load()).textSpeed).toBe('normal');
  });
});

describe('choice log', () => {
  it('records choices and returns them newest first', async () => {
    await repos.choices.append({
      chapter: 'ch1',
      node: 'c1_hand_choice',
      option: 'take',
      label: 'Take his hand',
      takenAt: 1,
    });
    await repos.choices.append({
      chapter: 'ch2',
      node: 'c2_truth_choice',
      option: 'truth',
      label: 'Tell her the truth',
      takenAt: 2,
    });

    const all = await repos.choices.list();
    expect(all.map((c) => c.option)).toEqual(['truth', 'take']);
  });

  it('narrows to one chapter', async () => {
    await repos.choices.append({
      chapter: 'ch1', node: 'a', option: 'x', label: 'X', takenAt: 1,
    });
    await repos.choices.append({
      chapter: 'ch2', node: 'b', option: 'y', label: 'Y', takenAt: 2,
    });

    const ch1 = await repos.choices.list('ch1');
    expect(ch1).toHaveLength(1);
    expect(ch1[0].option).toBe('x');
  });

  it('keeps the label as the player read it', async () => {
    await repos.choices.append({
      chapter: 'ch1',
      node: 'c1_ask',
      option: 'ticket',
      label: 'Show him the ticket',
      takenAt: 5,
    });
    expect((await repos.choices.list())[0].label).toBe('Show him the ticket');
  });
});

describe('diagnostics and recovery', () => {
  it('reports a healthy database', async () => {
    await repos.saves.save(sampleSave());
    expect(await repos.diagnose()).toEqual({ ok: true, problems: [] });
  });

  it('reports missing tables', async () => {
    driver.run('DROP TABLE flags;');
    const result = await repos.diagnose();
    expect(result.ok).toBe(false);
    expect(result.problems[0]).toMatch(/flags/);
  });

  it('reports an unreadable appearance blob', async () => {
    await repos.saves.save(sampleSave());
    driver.run('UPDATE save_slot SET appearance = ? WHERE id = 1;', ['{{{']);
    const result = await repos.diagnose();
    expect(result.ok).toBe(false);
    expect(result.problems.join(' ')).toMatch(/appearance/i);
  });

  it('reports a save that points at a chapter but no scene', async () => {
    await repos.saves.save(sampleSave());
    driver.run('UPDATE save_slot SET node = NULL WHERE id = 1;');
    const result = await repos.diagnose();
    expect(result.ok).toBe(false);
    expect(result.problems.join(' ')).toMatch(/scene/i);
  });

  it('rebuilds a database whose schema was destroyed', async () => {
    await repos.saves.save(sampleSave());
    driver.run('DROP TABLE diary_entries;');
    driver.run('DROP TABLE flags;');
    expect((await repos.diagnose()).ok).toBe(false);

    await repos.rebuild();

    expect((await repos.diagnose()).ok).toBe(true);
    expect(verifySchema(driver).ok).toBe(true);
    // A rebuild is a fresh start, not a restore.
    expect(await repos.saves.exists()).toBe(false);
  });

  it('leaves a usable database after a rebuild', async () => {
    await repos.rebuild();
    await repos.saves.save(sampleSave());
    expect((await repos.saves.load())!.character.name).toBe('Wren');
  });
});
