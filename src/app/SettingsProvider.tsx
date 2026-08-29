/**
 * Settings state.
 *
 * Loads once on mount and writes through on every change. Writes are fire-and-forget: a settings
 * toggle must feel instant, and a failed write is worth a console line, not a blocked UI or a
 * toggle that springs back under the player's finger.
 */

import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';

import { DEFAULT_SETTINGS, type Settings } from '../types/game';
import { useRepositories } from '../data/RepositoryProvider';

interface SettingsValue {
  settings: Settings;
  /** True until the stored settings have been read, so nothing flashes the defaults first. */
  ready: boolean;
  update: (patch: Partial<Settings>) => void;
}

const SettingsContext = createContext<SettingsValue | null>(null);

export function SettingsProvider({ children }: { children: React.ReactNode }) {
  const repositories = useRepositories();
  const [settings, setSettings] = useState<Settings>(DEFAULT_SETTINGS);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    let cancelled = false;
    repositories.settings
      .load()
      .then((loaded) => {
        if (!cancelled) setSettings(loaded);
      })
      .catch(() => {
        // Unreadable settings are not worth blocking launch over — the defaults are all valid.
      })
      .finally(() => {
        if (!cancelled) setReady(true);
      });
    return () => {
      cancelled = true;
    };
  }, [repositories]);

  const update = useCallback(
    (patch: Partial<Settings>) => {
      setSettings((current) => {
        const next = { ...current, ...patch };
        repositories.settings.save(next).catch(() => {});
        return next;
      });
    },
    [repositories],
  );

  const value = useMemo(() => ({ settings, ready, update }), [settings, ready, update]);

  return <SettingsContext.Provider value={value}>{children}</SettingsContext.Provider>;
}

export function useSettings(): SettingsValue {
  const value = useContext(SettingsContext);
  if (!value) {
    throw new Error('useSettings must be used inside a SettingsProvider.');
  }
  return value;
}
