/**
 * Vector helpers for face-embedding comparison.
 *
 * These are pure functions with no React Native / native dependencies so they
 * can be unit-tested in plain Node (see `__tests__/cosineSimilarity.test.ts`).
 */

/**
 * Cosine similarity between two equal-length vectors.
 *
 * Returns a value in [-1, 1]: 1 = same direction (identical faces),
 * 0 = orthogonal, -1 = opposite. Returns 0 if either vector has zero
 * magnitude (undefined direction).
 *
 * @throws RangeError if the vectors have different lengths.
 */
export function cosineSimilarity(a: readonly number[], b: readonly number[]): number {
  if (a.length !== b.length) {
    throw new RangeError(
      `cosineSimilarity: length mismatch (${a.length} vs ${b.length})`,
    );
  }

  let dot = 0;
  let magA = 0;
  let magB = 0;
  for (let i = 0; i < a.length; i++) {
    dot += a[i] * b[i];
    magA += a[i] * a[i];
    magB += b[i] * b[i];
  }

  const denom = Math.sqrt(magA) * Math.sqrt(magB);
  if (denom === 0) return 0;
  return dot / denom;
}

/**
 * Return a unit-length (L2-normalized) copy of a vector. Embeddings are stored
 * normalized so cosine similarity reduces to a dot product and stays stable.
 */
export function l2Normalize(v: readonly number[]): number[] {
  let mag = 0;
  for (let i = 0; i < v.length; i++) mag += v[i] * v[i];
  mag = Math.sqrt(mag);
  if (mag === 0) return v.slice();
  return v.map((x) => x / mag);
}

/**
 * Element-wise mean of several embeddings, re-normalized. Used to combine the
 * 1–3 reference photos captured during enrollment into one stable embedding.
 *
 * @throws RangeError if given no vectors, or vectors of differing length.
 */
export function averageEmbeddings(vectors: readonly number[][]): number[] {
  if (vectors.length === 0) {
    throw new RangeError('averageEmbeddings: need at least one vector');
  }
  const size = vectors[0].length;
  const sum = new Array<number>(size).fill(0);
  for (const v of vectors) {
    if (v.length !== size) {
      throw new RangeError('averageEmbeddings: vectors must be equal length');
    }
    for (let i = 0; i < size; i++) sum[i] += v[i];
  }
  for (let i = 0; i < size; i++) sum[i] /= vectors.length;
  return l2Normalize(sum);
}
