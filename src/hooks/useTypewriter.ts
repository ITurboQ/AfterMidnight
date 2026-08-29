/**
 * The typewriter reveal.
 *
 * Reveals prose a character at a time at the speed the player chose, and exposes `skip` so a tap
 * completes the line instead of advancing past it.
 *
 * Uses an interval that steps a character count rather than a per-character timeout chain: one
 * timer per line regardless of length, and cancelling it on unmount is a single `clearInterval`.
 */

import { useCallback, useEffect, useRef, useState } from 'react';

import { TEXT_SPEED_MS, type TextSpeed } from '../types/game';

export interface Typewriter {
  /** The text revealed so far. */
  shown: string;
  /** True once the whole line is visible. */
  complete: boolean;
  /** Reveals the rest immediately. */
  skip: () => void;
}

export function useTypewriter(text: string, speed: TextSpeed): Typewriter {
  const instant = speed === 'instant';
  const [count, setCount] = useState(() => (instant ? text.length : 0));
  const timer = useRef<ReturnType<typeof setInterval> | null>(null);

  const stop = useCallback(() => {
    if (timer.current !== null) {
      clearInterval(timer.current);
      timer.current = null;
    }
  }, []);

  useEffect(() => {
    stop();

    if (instant || text.length === 0) {
      setCount(text.length);
      return;
    }

    setCount(0);
    const perCharacter = TEXT_SPEED_MS[speed];

    // Below roughly 16ms an interval cannot keep up on a phone, so slow speeds get one character
    // per tick and fast speeds get several — the perceived rate is the same, the timer is not.
    const tickMs = Math.max(16, perCharacter);
    const charactersPerTick = Math.max(1, Math.round(tickMs / perCharacter));

    timer.current = setInterval(() => {
      setCount((current) => {
        const next = current + charactersPerTick;
        if (next >= text.length) {
          stop();
          return text.length;
        }
        return next;
      });
    }, tickMs);

    return stop;
  }, [text, speed, instant, stop]);

  const skip = useCallback(() => {
    stop();
    setCount(text.length);
  }, [stop, text.length]);

  return {
    shown: text.slice(0, count),
    complete: count >= text.length,
    skip,
  };
}
