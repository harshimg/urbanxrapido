// Ranks candidate providers for one wave. Pure function — unit-testable without a DB.
//
// score = 0.5 * proximity + 0.25 * rating + 0.25 * fairness
//   proximity: 1 at the job's doorstep, 0 at the edge of the wave radius
//   rating:    Bayesian-smoothed average (new providers start near 4.5, not 0 or 5)
//   fairness:  rises with minutes since the provider's last completed job (capped at 2 h),
//              so work rotates instead of always going to the same top-rated pro
//
// Acceptance rate is deliberately NOT a factor: skipping an offer never lowers a provider's
// future chances. That's the "fair to workers" promise in the product.

export interface Candidate {
  providerId: string;
  distanceM: number;
  ratingSum: number;
  ratingCount: number;
  /** Minutes since last completed job; null = never completed one. */
  idleMin: number | null;
}

export const WEIGHTS = { proximity: 0.5, rating: 0.25, fairness: 0.25 } as const;
const PRIOR_MEAN = 4.5;
const PRIOR_WEIGHT = 5;
const FAIRNESS_CAP_MIN = 120;

export function smoothedRating(sum: number, count: number): number {
  return (sum + PRIOR_MEAN * PRIOR_WEIGHT) / (count + PRIOR_WEIGHT);
}

export function scoreCandidate(c: Candidate, radiusM: number): number {
  const proximity = Math.max(0, 1 - c.distanceM / radiusM);
  const rating = smoothedRating(c.ratingSum, c.ratingCount) / 5;
  const idle = c.idleMin === null ? FAIRNESS_CAP_MIN : Math.min(c.idleMin, FAIRNESS_CAP_MIN);
  const fairness = idle / FAIRNESS_CAP_MIN;
  return WEIGHTS.proximity * proximity + WEIGHTS.rating * rating + WEIGHTS.fairness * fairness;
}

export function rankCandidates(cands: Candidate[], radiusM: number, limit: number) {
  return cands
    .map((c) => ({ ...c, score: scoreCandidate(c, radiusM) }))
    .sort((a, b) => b.score - a.score || a.distanceM - b.distanceM)
    .slice(0, limit);
}
