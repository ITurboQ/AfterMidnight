/**
 * Repository injection.
 *
 * The app builds its repositories over an expo-sqlite driver; the tests inject a set built over
 * sql.js. Nothing below this provider knows which it got, which is the point of the interface —
 * and the reason the render test can mount the entire app without a native module in sight.
 */

import React, { createContext, useContext, useMemo } from 'react';

import { createExpoDriver } from './driver';
import { createSqliteRepositories, type Repositories } from './repositories';

const RepositoryContext = createContext<Repositories | null>(null);

export function RepositoryProvider({
  children,
  repositories,
}: {
  children: React.ReactNode;
  /** Supplied by tests. In the app this is omitted and a real SQLite database is opened. */
  repositories?: Repositories;
}) {
  const value = useMemo(
    () => repositories ?? createSqliteRepositories(createExpoDriver()),
    [repositories],
  );

  return <RepositoryContext.Provider value={value}>{children}</RepositoryContext.Provider>;
}

export function useRepositories(): Repositories {
  const value = useContext(RepositoryContext);
  if (!value) {
    throw new Error('useRepositories must be used inside a RepositoryProvider.');
  }
  return value;
}
