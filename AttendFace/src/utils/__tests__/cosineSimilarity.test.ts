import { describe, expect, it } from '@jest/globals';

import {
  averageEmbeddings,
  cosineSimilarity,
  l2Normalize,
} from '../cosineSimilarity';

describe('cosineSimilarity', () => {
  it('returns 1 for identical vectors', () => {
    expect(cosineSimilarity([1, 2, 3], [1, 2, 3])).toBeCloseTo(1, 6);
  });

  it('is scale-invariant (direction only)', () => {
    expect(cosineSimilarity([1, 0], [5, 0])).toBeCloseTo(1, 6);
  });

  it('returns 0 for orthogonal vectors', () => {
    expect(cosineSimilarity([1, 0], [0, 1])).toBeCloseTo(0, 6);
  });

  it('returns -1 for opposite vectors', () => {
    expect(cosineSimilarity([1, 1], [-1, -1])).toBeCloseTo(-1, 6);
  });

  it('returns 0 when either vector is all zeros', () => {
    expect(cosineSimilarity([0, 0, 0], [1, 2, 3])).toBe(0);
  });

  it('throws on length mismatch', () => {
    expect(() => cosineSimilarity([1, 2], [1, 2, 3])).toThrow(RangeError);
  });

  it('ranks a near-duplicate above an unrelated vector', () => {
    const reference = [0.9, 0.1, 0.2];
    const sameish = [0.88, 0.12, 0.19];
    const different = [-0.5, 0.7, -0.6];
    expect(cosineSimilarity(reference, sameish)).toBeGreaterThan(
      cosineSimilarity(reference, different),
    );
  });
});

describe('l2Normalize', () => {
  it('produces a unit-length vector', () => {
    const v = l2Normalize([3, 4]);
    const mag = Math.sqrt(v[0] * v[0] + v[1] * v[1]);
    expect(mag).toBeCloseTo(1, 6);
  });

  it('leaves a zero vector unchanged instead of dividing by zero', () => {
    expect(l2Normalize([0, 0])).toEqual([0, 0]);
  });
});

describe('averageEmbeddings', () => {
  it('averages then normalizes', () => {
    const avg = averageEmbeddings([
      [1, 0],
      [0, 1],
    ]);
    // mean is [0.5, 0.5] -> normalized to [0.707, 0.707]
    expect(avg[0]).toBeCloseTo(Math.SQRT1_2, 6);
    expect(avg[1]).toBeCloseTo(Math.SQRT1_2, 6);
  });

  it('throws on empty input', () => {
    expect(() => averageEmbeddings([])).toThrow(RangeError);
  });

  it('throws when vectors differ in length', () => {
    expect(() => averageEmbeddings([[1, 2], [1, 2, 3]])).toThrow(RangeError);
  });
});
