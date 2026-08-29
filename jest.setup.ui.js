/**
 * Setup for the UI smoke test.
 *
 * The native modules the app touches at import time — SQLite, audio, the splash screen — have no
 * implementation under Jest, so they are replaced with the smallest fakes that let a render
 * happen. The database in particular is injected as a real sql.js instance by the test itself;
 * this file only has to stop `expo-sqlite` from throwing when it is imported.
 */

// Gesture Handler and Reanimated both reach for native modules the moment they are imported.
// Their own shipped Jest setups install the fakes; without these the very first render throws
// before any component code runs.
require('react-native-gesture-handler/jestSetup');

jest.mock('expo-sqlite', () => ({
  openDatabaseSync: () => {
    throw new Error('The UI test must inject a database rather than opening a real one.');
  },
}));

jest.mock('expo-splash-screen', () => ({
  preventAutoHideAsync: jest.fn(() => Promise.resolve()),
  hideAsync: jest.fn(() => Promise.resolve()),
  setOptions: jest.fn(),
}));

// expo-audio drives the ambience bed. Under test there is no audio session, and the provider only
// needs the player object to exist and accept calls.
jest.mock('expo-audio', () => ({
  createAudioPlayer: jest.fn(() => ({
    play: jest.fn(),
    pause: jest.fn(),
    remove: jest.fn(),
    seekTo: jest.fn(),
    loop: false,
    volume: 1,
  })),
  setAudioModeAsync: jest.fn(() => Promise.resolve()),
  useAudioPlayer: jest.fn(() => ({ play: jest.fn(), pause: jest.fn(), remove: jest.fn() })),
}));

jest.mock('expo-haptics', () => ({
  impactAsync: jest.fn(() => Promise.resolve()),
  selectionAsync: jest.fn(() => Promise.resolve()),
  notificationAsync: jest.fn(() => Promise.resolve()),
  ImpactFeedbackStyle: { Light: 'light', Medium: 'medium', Heavy: 'heavy' },
  NotificationFeedbackType: { Success: 'success', Warning: 'warning', Error: 'error' },
}));
