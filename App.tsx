/**
 * App root.
 *
 * Provider order matters and is not arbitrary:
 *
 *   SafeArea -> Gesture -> Repository -> Settings -> Audio -> Game -> Navigator
 *
 * Repositories come first because Settings reads from them; Audio comes after Settings because it
 * respects the ambience toggle; Game comes last because it is the heaviest consumer and wants
 * everything else already in place.
 *
 * The splash screen is held until the save has been read, so the first painted frame is the real
 * menu rather than an empty street that pops into content a moment later.
 */

import React, { useCallback, useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import * as SplashScreen from 'expo-splash-screen';
import * as SystemUI from 'expo-system-ui';

import { palette } from './src/theme';
import { RepositoryProvider } from './src/data/RepositoryProvider';
import { SettingsProvider } from './src/app/SettingsProvider';
import { AudioProvider } from './src/app/AudioProvider';
import { GameProvider, useGame } from './src/app/GameProvider';
import { RootNavigator } from './src/navigation/RootNavigator';
import type { Repositories } from './src/data/repositories';

// Failing to hold the splash is not worth crashing over — the app simply appears a frame earlier.
SplashScreen.preventAutoHideAsync().catch(() => {});

/**
 * Hides the splash once the game state has settled.
 *
 * Lives inside the providers because it needs `useGame`, and the splash must not lift while the
 * save is still loading.
 */
function SplashGate({ children }: { children: React.ReactNode }) {
  const { status } = useGame();
  const [hidden, setHidden] = useState(false);

  const onReady = useCallback(async () => {
    if (hidden || status === 'loading') return;
    setHidden(true);
    await SplashScreen.hideAsync().catch(() => {});
  }, [hidden, status]);

  useEffect(() => {
    void onReady();
  }, [onReady]);

  return <>{children}</>;
}

export default function App() {
  useEffect(() => {
    // The window background behind every screen, so a rotation or a keyboard dismissal never
    // reveals a white gap under the app.
    SystemUI.setBackgroundColorAsync(palette.ink).catch(() => {});
  }, []);

  return (
    <SafeAreaProvider>
      <GestureHandlerRootView style={styles.root}>
        <View style={styles.root}>
          <StatusBar style="light" translucent />
          <RepositoryProvider>
            <SettingsProvider>
              <AudioProvider>
                <GameProvider>
                  <SplashGate>
                    <RootNavigator />
                  </SplashGate>
                </GameProvider>
              </AudioProvider>
            </SettingsProvider>
          </RepositoryProvider>
        </View>
      </GestureHandlerRootView>
    </SafeAreaProvider>
  );
}

/**
 * The same tree with injected repositories, for the render test.
 *
 * Exported from here rather than duplicated in the test so that a provider added to `App` and not
 * to this export becomes an immediate test failure instead of silent drift.
 */
export function TestApp({ repositories }: { repositories: Repositories }) {
  return (
    <SafeAreaProvider
      initialMetrics={{
        frame: { x: 0, y: 0, width: 390, height: 844 },
        insets: { top: 47, left: 0, right: 0, bottom: 34 },
      }}
    >
      <GestureHandlerRootView style={styles.root}>
        <RepositoryProvider repositories={repositories}>
          <SettingsProvider>
            <AudioProvider>
              <GameProvider>
                <RootNavigator />
              </GameProvider>
            </AudioProvider>
          </SettingsProvider>
        </RepositoryProvider>
      </GestureHandlerRootView>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: palette.ink,
  },
});
