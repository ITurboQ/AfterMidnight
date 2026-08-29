/**
 * The save, and everything that mutates it.
 *
 * One provider owns the player's save so that the story screen, the diary, the characters screen
 * and the chapter list all read the same object and none of them can drift. The story screen
 * pushes state here after every node; everything else only reads.
 *
 * The load path runs `diagnose()` first. That is what turns a corrupted database from a crash on
 * the first query into the error state the brief asks for, with a recovery the player can take.
 */

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';

import type { GameState, PlayerCharacter, SaveGame, StoryPosition } from '../types/game';
import type { ChapterId } from '../types/story';
import { createInitialState } from '../domain/state';
import { useRepositories } from '../data/RepositoryProvider';

export type GameStatus = 'loading' | 'ready' | 'error';

interface GameValue {
  status: GameStatus;
  /** Populated when `status` is `'error'` — rendered verbatim by the recovery screen. */
  problems: string[];
  save: SaveGame | null;
  /** True when there is a character to continue with. */
  hasSave: boolean;
  /** True when there is a chapter in progress, not merely a character. */
  canContinue: boolean;

  startNewGame: (character: PlayerCharacter) => Promise<void>;
  updateCharacter: (character: PlayerCharacter) => Promise<void>;
  /** Called by the story screen after every node. */
  persist: (state: GameState, position: StoryPosition | null) => Promise<void>;
  logChoice: (choice: {
    chapter: ChapterId;
    node: string;
    option: string;
    label: string;
  }) => Promise<void>;
  resetAll: () => Promise<void>;
  /** Rebuilds the database. Offered by the error screen. */
  repair: () => Promise<void>;
  reload: () => Promise<void>;
}

const GameContext = createContext<GameValue | null>(null);

export function GameProvider({ children }: { children: React.ReactNode }) {
  const repositories = useRepositories();
  const [status, setStatus] = useState<GameStatus>('loading');
  const [problems, setProblems] = useState<string[]>([]);
  const [save, setSave] = useState<SaveGame | null>(null);

  const load = useCallback(async () => {
    setStatus('loading');
    try {
      const health = await repositories.diagnose();
      if (!health.ok) {
        setProblems(health.problems);
        setStatus('error');
        return;
      }
      const loaded = await repositories.saves.load();
      setSave(loaded);
      setProblems([]);
      setStatus('ready');
    } catch (error) {
      // Anything thrown this far up is unexpected, so surface it rather than swallowing it —
      // the recovery screen can still offer a rebuild.
      setProblems([(error as Error).message]);
      setStatus('error');
    }
  }, [repositories]);

  useEffect(() => {
    void load();
  }, [load]);

  /** Writes a save and mirrors it into state, so readers never lag the database. */
  const write = useCallback(
    async (next: SaveGame) => {
      const stamped = { ...next, updatedAt: Date.now() };
      setSave(stamped);
      await repositories.saves.save(stamped);
    },
    [repositories],
  );

  const startNewGame = useCallback(
    async (character: PlayerCharacter) => {
      // A new game clears the previous one outright, including the choice log — otherwise the
      // diary's decision list would show choices from a run that no longer exists.
      await repositories.saves.clear();
      await repositories.choices.clear();
      await write({
        character,
        state: createInitialState(),
        position: null,
        updatedAt: Date.now(),
      });
    },
    [repositories, write],
  );

  const updateCharacter = useCallback(
    async (character: PlayerCharacter) => {
      const current = save;
      if (!current) {
        await startNewGame(character);
        return;
      }
      await write({ ...current, character });
    },
    [save, startNewGame, write],
  );

  const persist = useCallback(
    async (state: GameState, position: StoryPosition | null) => {
      setSave((current) => {
        if (!current) return current;
        const next = { ...current, state, position, updatedAt: Date.now() };
        // Written outside the setter's return so the UI updates on this frame rather than
        // waiting for the database round trip.
        repositories.saves.save(next).catch(() => {});
        return next;
      });
    },
    [repositories],
  );

  const logChoice = useCallback(
    async (choice: { chapter: ChapterId; node: string; option: string; label: string }) => {
      await repositories.choices
        .append({ ...choice, takenAt: Date.now() })
        .catch(() => {
          // The choice log is a nicety for the diary, not part of progression. Losing a row must
          // never interrupt the story.
        });
    },
    [repositories],
  );

  const resetAll = useCallback(async () => {
    await repositories.saves.clear();
    await repositories.choices.clear();
    setSave(null);
  }, [repositories]);

  const repair = useCallback(async () => {
    await repositories.rebuild();
    setSave(null);
    await load();
  }, [repositories, load]);

  const value = useMemo<GameValue>(
    () => ({
      status,
      problems,
      save,
      hasSave: save !== null,
      canContinue: save?.position != null,
      startNewGame,
      updateCharacter,
      persist,
      logChoice,
      resetAll,
      repair,
      reload: load,
    }),
    [status, problems, save, startNewGame, updateCharacter, persist, logChoice, resetAll, repair, load],
  );

  return <GameContext.Provider value={value}>{children}</GameContext.Provider>;
}

export function useGame(): GameValue {
  const value = useContext(GameContext);
  if (!value) {
    throw new Error('useGame must be used inside a GameProvider.');
  }
  return value;
}
