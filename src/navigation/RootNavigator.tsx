/**
 * The navigator.
 *
 * Screen transitions are cross-fades rather than the platform's default slide. A hard slide
 * between a menu and a rain-soaked street breaks the atmosphere the whole app is built around,
 * and the brief rules out "default RN screen-snap navigation" explicitly.
 *
 * The error state is handled here rather than inside a screen: if the save cannot be read, there
 * is no screen worth showing, so the recovery flow replaces the whole navigator.
 */

import { useCallback, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { DarkTheme, NavigationContainer, type Theme } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';

import { palette } from '../theme';
import { Backdrop } from '../components/scene/Backdrop';
import { ErrorState, LoadingState } from '../components/StateViews';
import { Screen } from '../components/Layout';
import { useGame } from '../app/GameProvider';
import { MenuScreen } from '../screens/MenuScreen';
import { CreatorScreen } from '../screens/CreatorScreen';
import { StoryScreen } from '../screens/StoryScreen';
import { DiaryScreen } from '../screens/DiaryScreen';
import { CharactersScreen } from '../screens/CharactersScreen';
import { ChaptersScreen } from '../screens/ChaptersScreen';
import { SettingsScreen } from '../screens/SettingsScreen';
import type { RootStackParamList } from './types';

const Stack = createNativeStackNavigator<RootStackParamList>();

/** Navigation's own theme, so the container's background never flashes white between screens. */
const navigationTheme: Theme = {
  ...DarkTheme,
  colors: {
    ...DarkTheme.colors,
    background: palette.ink,
    card: palette.night,
    text: palette.text,
    border: palette.fog,
    primary: palette.plumBright,
    notification: palette.amber,
  },
};

export function RootNavigator() {
  const { status, problems, reload, repair } = useGame();
  const [recovering, setRecovering] = useState(false);

  const onRetry = useCallback(async () => {
    setRecovering(true);
    try {
      await reload();
    } finally {
      setRecovering(false);
    }
  }, [reload]);

  const onRebuild = useCallback(async () => {
    setRecovering(true);
    try {
      await repair();
    } finally {
      setRecovering(false);
    }
  }, [repair]);

  if (status === 'error') {
    return (
      <View style={styles.root}>
        <Backdrop
          scene={{ location: 'alley', weather: 'fog', light: 'anomaly' }}
          dim={0.62}
        />
        <Screen>
          <ErrorState
            problems={problems}
            onRetry={onRetry}
            onRebuild={onRebuild}
            busy={recovering}
          />
        </Screen>
      </View>
    );
  }

  if (status === 'loading') {
    return (
      <View style={styles.root}>
        <Backdrop scene={{ location: 'nightStreet', weather: 'rain', light: 'dark' }} dim={0.5} />
        <LoadingState message="After midnight..." />
      </View>
    );
  }

  return (
    <NavigationContainer theme={navigationTheme}>
      <Stack.Navigator
        initialRouteName="Menu"
        screenOptions={{
          headerShown: false,
          // A cross-dissolve on every route change, matching the scene transitions inside the
          // story screen so the whole app moves the same way.
          animation: 'fade',
          animationDuration: 260,
          contentStyle: { backgroundColor: palette.ink },
        }}
      >
        <Stack.Screen name="Menu" component={MenuScreen} />
        <Stack.Screen name="Creator" component={CreatorScreen} />
        <Stack.Screen name="Chapters" component={ChaptersScreen} />
        <Stack.Screen name="Story" component={StoryScreen} />
        <Stack.Screen name="Diary" component={DiaryScreen} />
        <Stack.Screen name="Characters" component={CharactersScreen} />
        <Stack.Screen name="Settings" component={SettingsScreen} />
      </Stack.Navigator>
    </NavigationContainer>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: palette.ink,
  },
});
