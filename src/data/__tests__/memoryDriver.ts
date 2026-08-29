/**
 * A `SqlDriver` backed by sql.js, for the Node test process.
 *
 * This is real SQLite compiled to WebAssembly, not a fake: the tests exercise the same SQL,
 * the same constraints and the same transaction semantics the device runs. A hand-written mock
 * would pass while the actual `ON CONFLICT` clause was wrong.
 */

import initSqlJs, { type Database } from 'sql.js';
import type { SqlDriver, SqlValue } from '../driver';

export interface MemoryDriver extends SqlDriver {
  /** The underlying database, for tests that need to corrupt it deliberately. */
  raw(): Database;
}

export async function createMemoryDriver(): Promise<MemoryDriver> {
  const SQL = await initSqlJs();
  const db = new SQL.Database();

  db.run('PRAGMA foreign_keys = ON;');

  return {
    run(sql: string, params: SqlValue[] = []) {
      db.run(sql, params);
    },

    all<T>(sql: string, params: SqlValue[] = []) {
      const statement = db.prepare(sql);
      statement.bind(params);
      const rows: T[] = [];
      while (statement.step()) rows.push(statement.getAsObject() as T);
      statement.free();
      return rows;
    },

    get<T>(sql: string, params: SqlValue[] = []) {
      const statement = db.prepare(sql);
      statement.bind(params);
      const row = statement.step() ? (statement.getAsObject() as T) : null;
      statement.free();
      return row;
    },

    transaction(work: () => void) {
      db.run('BEGIN');
      try {
        work();
        db.run('COMMIT');
      } catch (error) {
        db.run('ROLLBACK');
        throw error;
      }
    },

    close() {
      db.close();
    },

    raw() {
      return db;
    },
  };
}
