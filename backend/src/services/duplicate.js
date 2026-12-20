import * as IssueRepo from '../repositories/issues.js';
import { distanceMeters, bboxAround, textSimilarity } from '../utils/geo.js';

export const DUPLICATE_RADIUS_M = 150;
export const DUPLICATE_TEXT_THRESHOLD = 0.25;

/**
 * Four-way duplicate check (spec): same category + within 150 m + still open
 * + similar words. Returns matches sorted by distance, each with its signals
 * so the UI can explain why it matched.
 */
export async function findDuplicates({ categoryId, lat, lng, description, excludeId = null }) {
  const box = bboxAround(lat, lng, DUPLICATE_RADIUS_M);
  const candidates = await IssueRepo.near(lat, lng, {
    radiusBox: box, categoryId, openOnly: true, excludeId, limit: 100,
  });
  return candidates
    .map((issue) => ({
      issue,
      distanceM: Math.round(distanceMeters(lat, lng, issue.lat, issue.lng)),
      textSimilarity: Number(textSimilarity(description, issue.description).toFixed(3)),
    }))
    .filter((m) => m.distanceM <= DUPLICATE_RADIUS_M && m.textSimilarity >= DUPLICATE_TEXT_THRESHOLD)
    .sort((a, b) => a.distanceM - b.distanceM);
}
