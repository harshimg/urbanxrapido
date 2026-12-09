import { describe, expect, it } from 'vitest';
import { rankCandidates, scoreCandidate, smoothedRating } from '../src/dispatch/scoring';

const base = { ratingSum: 45, ratingCount: 10, idleMin: 30 };

describe('scoring', () => {
  it('prefers the closer provider when everything else is equal', () => {
    const ranked = rankCandidates(
      [
        { providerId: 'far', distanceM: 2500, ...base },
        { providerId: 'near', distanceM: 500, ...base },
      ],
      3000,
      5,
    );
    expect(ranked.map((r) => r.providerId)).toEqual(['near', 'far']);
  });

  it('rotates work: a provider idle for 2h can beat a slightly closer one who just finished a job', () => {
    const justWorked = scoreCandidate({ providerId: 'a', distanceM: 800, ratingSum: 45, ratingCount: 10, idleMin: 0 }, 3000);
    const idle = scoreCandidate({ providerId: 'b', distanceM: 1200, ratingSum: 45, ratingCount: 10, idleMin: 120 }, 3000);
    expect(idle).toBeGreaterThan(justWorked);
  });

  it('smooths ratings so a brand-new provider is neither 0 nor a perfect 5', () => {
    expect(smoothedRating(0, 0)).toBeCloseTo(4.5);
    expect(smoothedRating(5, 1)).toBeLessThan(5);
    expect(smoothedRating(10, 10)).toBeLessThan(smoothedRating(50, 10));
  });

  it('caps the result at the wave size', () => {
    const many = Array.from({ length: 12 }, (_, i) => ({ providerId: `p${i}`, distanceM: i * 100, ...base }));
    expect(rankCandidates(many, 3000, 5)).toHaveLength(5);
  });
});
