import { MATCH_THRESHOLD } from '@/constants';
import type { MatchResult, Student } from '@/types';
import { cosineSimilarity } from '@/utils/cosineSimilarity';

/**
 * Find the enrolled student whose embedding is most similar to `probe`.
 * Returns the best candidate and its score regardless of threshold; callers
 * decide using `matched`.
 */
export function bestMatch(
  probe: readonly number[],
  students: readonly Student[],
  threshold: number = MATCH_THRESHOLD,
): { result: MatchResult | null; matched: boolean } {
  let best: MatchResult | null = null;
  for (const student of students) {
    if (student.embedding.length !== probe.length) continue;
    const similarity = cosineSimilarity(probe, student.embedding);
    if (!best || similarity > best.similarity) {
      best = { student, similarity };
    }
  }
  return { result: best, matched: best != null && best.similarity >= threshold };
}
