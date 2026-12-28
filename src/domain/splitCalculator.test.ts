import { describe, expect, it } from 'vitest';
import {
  calculateEqualSplits,
  calculateExactSplits,
  calculatePercentageSplits,
} from './splitCalculator';

describe('splitCalculator', () => {
  it('handles equal split with prime divisors and zero lost cents', () => {
    const res = calculateEqualSplits(10000, ['a', 'b', 'c']);
    expect(res.valid).toBe(true);
    expect(res.splits.map((s) => s.amountCents)).toEqual([3334, 3333, 3333]);
    expect(res.splits.reduce((sum, s) => sum + s.amountCents, 0)).toBe(10000);

    const tiny = calculateEqualSplits(1, ['a', 'b', 'c', 'd']);
    expect(tiny.valid).toBe(true);
    expect(tiny.splits.map((s) => s.amountCents)).toEqual([1, 0, 0, 0]);
  });

  it('handles percentage split with Largest Remainder Method', () => {
    const res = calculatePercentageSplits(1000, [
      { memberId: 'a', percent: 33.33 },
      { memberId: 'b', percent: 33.33 },
      { memberId: 'c', percent: 33.34 },
    ]);
    expect(res.valid).toBe(true);
    expect(res.splits.reduce((sum, s) => sum + s.amountCents, 0)).toBe(1000);
  });

  it('rejects percentage splits not totaling 100%', () => {
    const res = calculatePercentageSplits(1000, [
      { memberId: 'a', percent: 50 },
      { memberId: 'b', percent: 40 },
    ]);
    expect(res.valid).toBe(false);
    expect(res.remainingBps).toBe(1000);
  });

  it('validates exact splits strictly', () => {
    const valid = calculateExactSplits(5000, [
      { memberId: 'a', amountCents: 3000 },
      { memberId: 'b', amountCents: 2000 },
    ]);
    expect(valid.valid).toBe(true);

    const invalid = calculateExactSplits(5000, [
      { memberId: 'a', amountCents: 3000 },
      { memberId: 'b', amountCents: 1500 },
    ]);
    expect(invalid.valid).toBe(false);
    expect(invalid.remainingCents).toBe(500);
  });
});
