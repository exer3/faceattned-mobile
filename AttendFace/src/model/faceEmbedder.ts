/**
 * Face embedder: turns a cropped face image into an L2-normalized embedding
 * vector that can be compared with `cosineSimilarity`.
 *
 * ───────────────────────────────────────────────────────────────────────────
 *  HOW THIS WORKS / WHAT YOU NEED TO DO
 * ───────────────────────────────────────────────────────────────────────────
 *  1. Drop a face-recognition model (MobileFaceNet / ArcFace) in ONNX format at
 *       assets/models/mobilefacenet.onnx      (see assets/models/README.md)
 *  2. Uncomment the `require(...)` on MODEL_MODULE below.
 *  3. Implement `preprocess()` (decode -> crop -> resize -> normalize). See the
 *     TODO there. Until then the embedder runs in DEMO mode (see below).
 *
 *  DEMO mode: when no model is bundled, `getMode()` returns 'mock'. Real face
 *  recognition is impossible without the model, so the UI clearly labels this
 *  and `simulateProbeEmbedding()` is used to exercise the full capture →
 *  match → attendance pipeline. NEVER ship DEMO mode to real classrooms.
 * ───────────────────────────────────────────────────────────────────────────
 */
import { InferenceSession, Tensor } from 'onnxruntime-react-native';
import { Asset } from 'expo-asset';

import { EMBEDDING_SIZE, MODEL_INPUT_SIZE } from '@/constants';
import { l2Normalize } from '@/utils/cosineSimilarity';
import type { Student } from '@/types';
import type { Bounds } from 'react-native-vision-camera-face-detector';

// TODO: After you place the file at assets/models/mobilefacenet.onnx, uncomment:
// import MODEL_MODULE from '../../assets/models/mobilefacenet.onnx';
const MODEL_MODULE: number | null = null;

export type EmbedderMode = 'onnx' | 'mock';

export interface FaceImage {
  /** `file://` URI of the captured photo containing the face. */
  uri: string;
  /** Face bounding box within the photo (from the detector), if known. */
  bounds?: Bounds;
}

let session: InferenceSession | null = null;
let mode: EmbedderMode = 'mock';
let initPromise: Promise<void> | null = null;

/** Initialize once. Safe to call repeatedly. */
export function initFaceEmbedder(): Promise<void> {
  if (!initPromise) {
    initPromise = (async () => {
      if (MODEL_MODULE == null) {
        mode = 'mock';
        return;
      }
      try {
        const asset = Asset.fromModule(MODEL_MODULE);
        await asset.downloadAsync();
        const uri = asset.localUri ?? asset.uri;
        session = await InferenceSession.create(uri.replace('file://', ''));
        mode = 'onnx';
      } catch (err) {
        // Fall back to DEMO rather than crashing the app on a bad model file.
        console.warn('[faceEmbedder] failed to load ONNX model, using DEMO mode:', err);
        mode = 'mock';
      }
    })();
  }
  return initPromise;
}

export function getMode(): EmbedderMode {
  return mode;
}

/**
 * Produce an embedding for the face in `image`.
 * In 'onnx' mode this runs the real model; in 'mock' mode it returns a
 * deterministic pseudo-embedding (NOT face-aware — demo plumbing only).
 */
export async function embed(image: FaceImage): Promise<number[]> {
  await initFaceEmbedder();
  if (mode === 'onnx' && session) {
    const input = await preprocess(image);
    const feeds: Record<string, Tensor> = { [session.inputNames[0]]: input };
    const output = await session.run(feeds);
    const raw = output[session.outputNames[0]].data as Float32Array;
    return l2Normalize(Array.from(raw));
  }
  return mockEmbedding(`${image.uri}|${boundsKey(image.bounds)}`);
}

/**
 * Decode -> crop to `bounds` -> resize to MODEL_INPUT_SIZE -> normalize ->
 * pack into an NCHW Float32 tensor [1, 3, H, W].
 *
 * TODO(model): There is no JPEG decoder in JS on RN. Implement one of:
 *   - read raw pixels from the VisionCamera frame and pass them here, or
 *   - use a native image lib (e.g. react-native-fast-tflite's GpuBuffer path,
 *     or a Nitro/expo image-manipulator resize) to get an RGB Uint8 buffer.
 * Most MobileFaceNet exports expect pixels mapped to [-1, 1]:  (px/255 - 0.5)/0.5.
 * Confirm channel order (RGB vs BGR) and layout (NCHW vs NHWC) for YOUR model.
 */
async function preprocess(_image: FaceImage): Promise<Tensor> {
  const size = MODEL_INPUT_SIZE;
  // Placeholder zero tensor with the right shape so the wiring type-checks.
  // Replace the buffer contents with real normalized pixels (see TODO above).
  const data = new Float32Array(1 * 3 * size * size);
  throw new Error(
    'faceEmbedder.preprocess() is not implemented yet — see the TODO in faceEmbedder.ts. ' +
      `Expected tensor shape [1,3,${size},${size}].`,
  );
  // eslint-disable-next-line no-unreachable
  return new Tensor('float32', data, [1, 3, size, size]);
}

/* ----------------------------- DEMO helpers ----------------------------- */

/** djb2 string hash -> 32-bit seed. */
function hashSeed(s: string): number {
  let h = 5381;
  for (let i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) | 0;
  return h >>> 0;
}

/** Deterministic PRNG so the same seed yields the same vector. */
function mulberry32(seed: number): () => number {
  let a = seed;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function mockEmbedding(seedStr: string): number[] {
  const rand = mulberry32(hashSeed(seedStr));
  const v = Array.from({ length: EMBEDDING_SIZE }, () => rand() * 2 - 1);
  return l2Normalize(v);
}

function boundsKey(b?: Bounds): string {
  if (!b) return 'nobounds';
  return [b.x, b.y, b.width, b.height].map((n) => Math.round(n)).join('_');
}

let demoCursor = 0;

/**
 * DEMO ONLY. Returns an embedding close to an enrolled student's (round-robin,
 * with light noise) so Kiosk/Class-Scan can be demonstrated end-to-end before a
 * real model is installed. Throws if there are no enrolled students.
 */
export function simulateProbeEmbedding(students: readonly Student[]): number[] {
  if (students.length === 0) {
    throw new Error('No enrolled students to simulate against.');
  }
  const target = students[demoCursor % students.length];
  demoCursor += 1;
  const noisy = target.embedding.map((x) => x + (Math.random() - 0.5) * 0.04);
  return l2Normalize(noisy);
}
