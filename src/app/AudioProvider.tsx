/**
 * Sound.
 *
 * One looping ambience bed plus a handful of one-shots. Players hold this game in a quiet room at
 * night, so every failure path here is silent rather than loud: a device that cannot open an
 * audio session gets no sound and no error, because a crash during the cold open would be a far
 * worse outcome than missing rain.
 *
 * Two separate settings, because they are genuinely different preferences: `ambienceEnabled`
 * controls the bed, `effectsEnabled` controls the taps and stings.
 */

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
} from 'react';
import { createAudioPlayer, setAudioModeAsync, type AudioPlayer } from 'expo-audio';

import { useSettings } from './SettingsProvider';

const SOURCES = {
  ambience: require('../../assets/audio/ambience-night.wav'),
  heartbeat: require('../../assets/audio/heartbeat.wav'),
  anomaly: require('../../assets/audio/anomaly.wav'),
  tap: require('../../assets/audio/tap.wav'),
  page: require('../../assets/audio/page.wav'),
};

export type Cue = 'heartbeat' | 'anomaly' | 'tap' | 'page';

interface AudioValue {
  /** Starts the looping night bed, if ambience is enabled. */
  startAmbience: () => void;
  stopAmbience: () => void;
  play: (cue: Cue) => void;
}

const AudioContext = createContext<AudioValue | null>(null);

/** Mixed well under the prose — this is a bed, not a soundtrack. */
const AMBIENCE_VOLUME = 0.34;
const CUE_VOLUME: Record<Cue, number> = {
  heartbeat: 0.7,
  anomaly: 0.65,
  tap: 0.3,
  page: 0.22,
};

export function AudioProvider({ children }: { children: React.ReactNode }) {
  const { settings } = useSettings();
  const ambience = useRef<AudioPlayer | null>(null);
  const cues = useRef<Partial<Record<Cue, AudioPlayer>>>({});
  const wantsAmbience = useRef(false);

  // Configure the session once. Failing here simply means the app runs silent.
  useEffect(() => {
    setAudioModeAsync({
      playsInSilentMode: false,
      shouldPlayInBackground: false,
      // The game must duck out of the way of anything the player is already listening to rather
      // than stopping it — this is a reading experience, and people read to their own music.
      interruptionMode: 'mixWithOthers',
    }).catch(() => {});
  }, []);

  // Players are created lazily and torn down on unmount, so a player is never left holding an
  // audio focus handle after the screen that used it has gone.
  useEffect(() => {
    const openCues = cues.current;
    return () => {
      ambience.current?.remove();
      ambience.current = null;
      for (const player of Object.values(openCues)) player?.remove();
      cues.current = {};
    };
  }, []);

  const stopAmbience = useCallback(() => {
    wantsAmbience.current = false;
    try {
      ambience.current?.pause();
    } catch {
      // A player removed by a teardown race is not worth reporting.
    }
  }, []);

  const startAmbience = useCallback(() => {
    wantsAmbience.current = true;
    if (!settings.ambienceEnabled) return;
    try {
      if (!ambience.current) {
        const player = createAudioPlayer(SOURCES.ambience);
        player.loop = true;
        player.volume = AMBIENCE_VOLUME;
        ambience.current = player;
      }
      ambience.current.play();
    } catch {
      // No audio session available: run silent.
    }
  }, [settings.ambienceEnabled]);

  // Turning ambience off mid-scene stops it immediately; turning it back on resumes only if a
  // screen had actually asked for it.
  useEffect(() => {
    if (!settings.ambienceEnabled) {
      try {
        ambience.current?.pause();
      } catch {
        /* ignore */
      }
    } else if (wantsAmbience.current) {
      startAmbience();
    }
  }, [settings.ambienceEnabled, startAmbience]);

  const play = useCallback(
    (cue: Cue) => {
      if (!settings.effectsEnabled) return;
      try {
        let player = cues.current[cue];
        if (!player) {
          player = createAudioPlayer(SOURCES[cue]);
          player.volume = CUE_VOLUME[cue];
          cues.current[cue] = player;
        }
        // Rewind before replaying, or a rapid second tap is inaudible.
        player.seekTo(0);
        player.play();
      } catch {
        /* run silent */
      }
    },
    [settings.effectsEnabled],
  );

  const value = useMemo(
    () => ({ startAmbience, stopAmbience, play }),
    [startAmbience, stopAmbience, play],
  );

  return <AudioContext.Provider value={value}>{children}</AudioContext.Provider>;
}

export function useAudio(): AudioValue {
  const value = useContext(AudioContext);
  if (!value) {
    throw new Error('useAudio must be used inside an AudioProvider.');
  }
  return value;
}
