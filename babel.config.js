module.exports = function babelConfig(api) {
  api.cache(true);
  return {
    presets: ['babel-preset-expo'],
    // react-native-worklets/plugin replaces react-native-reanimated/plugin in Reanimated 4.
    // It must stay last.
    plugins: ['react-native-worklets/plugin'],
  };
};
