/**
 * The database schema and its migrations.
 *
 * Normalised rather than one blob of JSON, for two reasons. It makes "which diary entry did I
 * find first" a query instead of an array scan, and it is the same shape the SQLAlchemy models in
 * `backend/` declare — so the future sync layer is a transport swap, not a data remodel.
 *
 * Migrations are numbered and additive. `user_version` records where a database is, and `migrate`
 * runs only what is missing, so an existing player's save survives an app update.
 */

import type { SqlDriver } from './driver';

/** Bump when adding a migration. */
export const SCHEMA_VERSION = 2;

/**
 * v1 — the launch schema.
 *
 * `save_slot` is pinned to a single row by a CHECK constraint: this game has one save, and a
 * constraint says so more reliably than every call site remembering to pass `id = 1`.
 */
const MIGRATION_1 = [
  `CREATE TABLE IF NOT EXISTS settings (
     key   TEXT PRIMARY KEY NOT NULL,
     value TEXT NOT NULL
   );`,

  `CREATE TABLE IF NOT EXISTS save_slot (
     id         INTEGER PRIMARY KEY CHECK (id = 1),
     name       TEXT    NOT NULL,
     appearance TEXT    NOT NULL,
     chapter    TEXT,
     node       TEXT,
     clock      INTEGER NOT NULL DEFAULT 0,
     updated_at INTEGER NOT NULL
   );`,

  `CREATE TABLE IF NOT EXISTS flags (
     flag  TEXT PRIMARY KEY NOT NULL,
     value INTEGER NOT NULL
   );`,

  `CREATE TABLE IF NOT EXISTS relationships (
     npc    TEXT PRIMARY KEY NOT NULL,
     trust  INTEGER NOT NULL DEFAULT 0,
     warmth INTEGER NOT NULL DEFAULT 0,
     met    INTEGER NOT NULL DEFAULT 0
   );`,

  // `found_order` preserves discovery order independently of insertion order, so the diary's
  // "newest first" sort survives a save/load round trip.
  `CREATE TABLE IF NOT EXISTS diary_entries (
     entry_id    TEXT PRIMARY KEY NOT NULL,
     found_order INTEGER NOT NULL
   );`,

  `CREATE TABLE IF NOT EXISTS chapter_progress (
     chapter      TEXT PRIMARY KEY NOT NULL,
     completed    INTEGER NOT NULL DEFAULT 0,
     completed_at INTEGER
   );`,

  `CREATE TABLE IF NOT EXISTS locations (
     location TEXT PRIMARY KEY NOT NULL
   );`,

  // Every decision the player has made, kept for the Diary's "key decisions" view and because a
  // branching game that cannot tell you what you chose is missing the point.
  `CREATE TABLE IF NOT EXISTS choice_log (
     id       INTEGER PRIMARY KEY AUTOINCREMENT,
     chapter  TEXT NOT NULL,
     node     TEXT NOT NULL,
     option   TEXT NOT NULL,
     label    TEXT NOT NULL,
     taken_at INTEGER NOT NULL
   );`,

  `CREATE INDEX IF NOT EXISTS idx_choice_log_chapter ON choice_log (chapter);`,
  `CREATE INDEX IF NOT EXISTS idx_diary_order ON diary_entries (found_order);`,
];

/**
 * v2 — remember the scene alongside the position.
 *
 * Added rather than folded into v1 so an existing save survives the update: SQLite fills the new
 * column with NULL, which the loader reads as "no scene recorded" and the story screen recovers
 * from on the next node that sets one.
 */
const MIGRATION_2 = [`ALTER TABLE save_slot ADD COLUMN scene TEXT;`];

/** Migrations by target version. Index 0 is unused; version numbers start at 1. */
const MIGRATIONS: string[][] = [[], MIGRATION_1, MIGRATION_2];

/** Reads `PRAGMA user_version`. A fresh database reports 0. */
export function currentVersion(driver: SqlDriver): number {
  const row = driver.get<{ user_version: number }>('PRAGMA user_version;');
  return row?.user_version ?? 0;
}

/**
 * Brings a database up to `SCHEMA_VERSION`.
 *
 * Runs inside one transaction per version, so a migration that fails partway leaves the database
 * at the previous version rather than in a half-migrated state that the next launch would try to
 * migrate again from the wrong starting point.
 */
export function migrate(driver: SqlDriver): { from: number; to: number } {
  const from = currentVersion(driver);

  for (let version = from + 1; version <= SCHEMA_VERSION; version += 1) {
    const statements = MIGRATIONS[version];
    if (!statements) continue;
    driver.transaction(() => {
      for (const sql of statements) driver.run(sql);
      // PRAGMA does not accept a bound parameter, and `version` is a loop counter over a literal
      // array, so there is no untrusted input in this interpolation.
      driver.run(`PRAGMA user_version = ${version};`);
    });
  }

  return { from, to: SCHEMA_VERSION };
}

/** Drops every row without dropping the tables — the "reset all progress" path. */
export function wipe(driver: SqlDriver): void {
  driver.transaction(() => {
    for (const table of [
      'save_slot',
      'flags',
      'relationships',
      'diary_entries',
      'chapter_progress',
      'locations',
      'choice_log',
    ]) {
      driver.run(`DELETE FROM ${table};`);
    }
  });
}

/** Table names the app expects to exist, for the integrity check on launch. */
export const REQUIRED_TABLES = [
  'settings',
  'save_slot',
  'flags',
  'relationships',
  'diary_entries',
  'chapter_progress',
  'locations',
  'choice_log',
] as const;

/**
 * Verifies the schema is intact.
 *
 * Called on launch. A missing table means the database file was truncated or replaced by
 * something that is not this app's database, and the error screen offers a rebuild rather than
 * letting the first query throw somewhere less explicable.
 */
export function verifySchema(driver: SqlDriver): { ok: boolean; missing: string[] } {
  const rows = driver.all<{ name: string }>(
    "SELECT name FROM sqlite_master WHERE type = 'table';",
  );
  const present = new Set(rows.map((r) => r.name));
  const missing = REQUIRED_TABLES.filter((t) => !present.has(t));
  return { ok: missing.length === 0, missing };
}
