/**
 * The database seam.
 *
 * Everything above this file talks to `SqlDriver`, never to `expo-sqlite` directly. Two reasons,
 * and both of them are load-bearing:
 *
 *   1. The repository tests run on plain Node against sql.js — a real SQLite engine, real SQL,
 *      real constraint violations — with no React Native transform and no emulator.
 *   2. The brief asks for a FastAPI backend to be swappable in later. The repositories are written
 *      against an interface, so an HTTP-backed implementation slots in without a screen changing.
 */

export type SqlValue = string | number | null;

export interface SqlDriver {
  /** Statements with no result set: DDL, INSERT, UPDATE, DELETE. */
  run(sql: string, params?: SqlValue[]): void;
  /** A SELECT returning zero or more rows. */
  all<T = Record<string, SqlValue>>(sql: string, params?: SqlValue[]): T[];
  /** A SELECT returning the first row, or null. */
  get<T = Record<string, SqlValue>>(sql: string, params?: SqlValue[]): T | null;
  /**
   * Runs `work` inside a transaction, rolling back if it throws.
   *
   * Saving a game touches six tables. Without this, an exception halfway through leaves a save
   * with a new chapter position but the old relationship values — which is a corrupted save that
   * looks perfectly valid.
   */
  transaction(work: () => void): void;
  close(): void;
}

/**
 * The expo-sqlite implementation.
 *
 * Imported lazily so that pulling in a repository from a Node test does not drag the native
 * module in with it. `openDatabaseSync` throws under Jest by design (see `jest.setup.ui.js`).
 */
export function createExpoDriver(databaseName = 'aftermidnight.db'): SqlDriver {
  // Required lazily: a top-level import would run on any import of this module, including from
  // the Node test process where the native module does not exist.
  // eslint-disable-next-line @typescript-eslint/no-var-requires
  const SQLite = require('expo-sqlite') as typeof import('expo-sqlite');
  const db = SQLite.openDatabaseSync(databaseName);

  // WAL keeps a write from blocking the read that paints the next scene. The story screen saves
  // on every node, so this is not a micro-optimisation.
  db.execSync('PRAGMA journal_mode = WAL;');
  db.execSync('PRAGMA foreign_keys = ON;');

  return {
    run(sql, params = []) {
      db.runSync(sql, params);
    },
    all<T>(sql: string, params: SqlValue[] = []) {
      return db.getAllSync(sql, params) as T[];
    },
    get<T>(sql: string, params: SqlValue[] = []) {
      return (db.getFirstSync(sql, params) as T | null) ?? null;
    },
    transaction(work) {
      db.execSync('BEGIN');
      try {
        work();
        db.execSync('COMMIT');
      } catch (error) {
        db.execSync('ROLLBACK');
        throw error;
      }
    },
    close() {
      db.closeSync();
    },
  };
}
