/**
 * Route definitions.
 *
 * `Story` carries an explicit chapter and an optional resume node. Passing the resume point as a
 * param rather than reading it from the save inside the screen is what lets Chapter Select start
 * a chapter from its beginning while Continue picks up mid-scene, with one screen serving both.
 */

import type { NavigatorScreenParams } from '@react-navigation/native';
import type { ChapterId } from '../types/story';

export type RootStackParamList = {
  Menu: undefined;
  Creator: { mode: 'new' | 'edit' } | undefined;
  Chapters: undefined;
  Story: { chapter: ChapterId; resumeNode?: string };
  Diary: undefined;
  Characters: undefined;
  Settings: undefined;
};

export type RootRoutes = NavigatorScreenParams<RootStackParamList>;
