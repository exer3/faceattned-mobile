// Learn more: https://docs.expo.dev/guides/customizing-metro/
const { getDefaultConfig } = require('expo/metro-config');

const config = getDefaultConfig(__dirname);

// Let Metro bundle the on-device model file(s) as static assets so they can be
// `require()`d and resolved with expo-asset. Drop your model in assets/models/.
config.resolver.assetExts.push('onnx', 'ort', 'tflite', 'bin');

module.exports = config;
