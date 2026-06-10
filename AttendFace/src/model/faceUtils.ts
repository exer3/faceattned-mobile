import type { Face } from 'react-native-vision-camera-face-detector';

/** Return the face with the largest bounding-box area, or null if none. */
export function largestFace(faces: readonly Face[]): Face | null {
  let best: Face | null = null;
  let bestArea = 0;
  for (const f of faces) {
    const area = f.bounds.width * f.bounds.height;
    if (area > bestArea) {
      bestArea = area;
      best = f;
    }
  }
  return best;
}
