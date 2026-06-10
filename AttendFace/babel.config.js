module.exports = function (api) {
  api.cache(true);
  return {
    // babel-preset-expo AUTOMATICALLY adds react-native-reanimated/plugin when
    // reanimated is installed (it also processes vision-camera frame-processor
    // worklets). Do NOT add a worklets/reanimated plugin manually here — doing
    // so runs the worklet transform twice and crashes startup with
    // "TypeError: Cannot read property 'install' of null".
    presets: ['babel-preset-expo'],
  };
};
