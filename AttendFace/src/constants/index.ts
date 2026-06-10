/**
 * Central tuning constants for AttendFace.
 *
 * Keep model-specific numbers (embedding size, input size, file name) in sync
 * with whatever model you drop into `assets/models/` — see the README.
 */

/**
 * Cosine-similarity score above which a scanned face is considered a match for
 * an enrolled student. 1.0 = identical direction, 0 = orthogonal.
 *
 * 0.6 is a reasonable default for MobileFaceNet/ArcFace embeddings. Raise it to
 * reduce false positives (stricter), lower it to reduce false negatives.
 */
export const MATCH_THRESHOLD = 0.6;

/**
 * Dimensionality of the embedding vector your model outputs.
 * MobileFaceNet is typically 128, ArcFace (glint360k/r100) is 512.
 * MUST match your `.onnx` model's output, or matching will be meaningless.
 */
export const EMBEDDING_SIZE = 128;

/** Square pixel size the face crop is resized to before being fed to the model. */
export const MODEL_INPUT_SIZE = 112;

/**
 * File name of the model bundled in `assets/models/`.
 * @see assets/models/README.md
 */
export const MODEL_FILENAME = 'mobilefacenet.onnx';

/** How many reference photos to capture/average when enrolling a student. */
export const MIN_ENROLL_PHOTOS = 1;
export const MAX_ENROLL_PHOTOS = 3;

/**
 * In Kiosk mode, a detected face must occupy at least this fraction of the
 * frame width before we attempt a check-in. Filters out distant bystanders.
 */
export const KIOSK_MIN_FACE_WIDTH_RATIO = 0.18;

/** Minimum gap between two kiosk check-ins so one person isn't scanned twice. */
export const KIOSK_COOLDOWN_MS = 3500;

/** Sub-directory (inside the app document directory) for student reference photos. */
export const STUDENT_PHOTO_DIR = 'student_photos';
