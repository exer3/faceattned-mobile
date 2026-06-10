// Allow importing bundled model files as Metro assets (see metro.config.js).
// `require('../../assets/models/mobilefacenet.onnx')` returns an asset module id.
declare module '*.onnx' {
  const asset: number;
  export default asset;
}
declare module '*.ort' {
  const asset: number;
  export default asset;
}
declare module '*.tflite' {
  const asset: number;
  export default asset;
}
