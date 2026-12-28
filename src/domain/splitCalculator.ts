import type { ExpenseSplit, SplitMode } from './types';

export interface SplitCalculationResult {
  valid: boolean;
  splits: ExpenseSplit[];
  error?: string;
  allocatedCents: number;
  remainingCents: number;
  allocatedBps?: number;
  remainingBps?: number;
}

/**
 * Distributes `totalCents` equally among `memberIds`.
 * Remainder cents are distributed 1 cent at a time to the first `remainder` members.
 */
export function calculateEqualSplits(totalCents: number, memberIds: string[]): SplitCalculationResult {
  if (memberIds.length === 0) {
    return {
      valid: false,
      splits: [],
      error: 'Select at least one member to split with.',
      allocatedCents: 0,
      remainingCents: totalCents,
    };
  }
  if (totalCents <= 0) {
    return {
      valid: false,
      splits: memberIds.map((memberId) => ({ memberId, amountCents: 0 })),
      error: 'Amount must be greater than $0.00.',
      allocatedCents: 0,
      remainingCents: 0,
    };
  }

  const count = memberIds.length;
  const base = Math.floor(totalCents / count);
  const remainder = totalCents % count;

  const splits: ExpenseSplit[] = memberIds.map((memberId, idx) => ({
    memberId,
    amountCents: idx < remainder ? base + 1 : base,
  }));

  return {
    valid: true,
    splits,
    allocatedCents: totalCents,
    remainingCents: 0,
  };
}

/**
 * Distributes `totalCents` by percentage (entered as decimal percentages, e.g. 33.33).
 * Uses basis points (10000 = 100.00%) and Hamilton's Largest Remainder Method for cent rounding.
 */
export function calculatePercentageSplits(
  totalCents: number,
  entries: Array<{ memberId: string; percent: number }>
): SplitCalculationResult {
  if (entries.length === 0) {
    return {
      valid: false,
      splits: [],
      error: 'Select at least one member to split with.',
      allocatedCents: 0,
      remainingCents: totalCents,
      allocatedBps: 0,
      remainingBps: 10000,
    };
  }

  const bpsEntries = entries.map((e) => ({
    memberId: e.memberId,
    bps: Number.isFinite(e.percent) ? Math.round(e.percent * 100) : 0,
  }));

  if (bpsEntries.some((e) => e.bps < 0)) {
    return {
      valid: false,
      splits: bpsEntries.map((e) => ({ memberId: e.memberId, amountCents: 0, percentageBps: e.bps })),
      error: 'Percentages cannot be negative.',
      allocatedCents: 0,
      remainingCents: totalCents,
      allocatedBps: 0,
      remainingBps: 10000,
    };
  }

  const totalBps = bpsEntries.reduce((sum, e) => sum + e.bps, 0);
  const remainingBps = 10000 - totalBps;

  if (totalCents <= 0) {
    return {
      valid: false,
      splits: bpsEntries.map((e) => ({ memberId: e.memberId, amountCents: 0, percentageBps: e.bps })),
      error: 'Amount must be greater than $0.00.',
      allocatedCents: 0,
      remainingCents: 0,
      allocatedBps: totalBps,
      remainingBps,
    };
  }

  // Largest Remainder Method (Hamilton's method)
  const rawShares = bpsEntries.map((e, index) => {
    const exact = (totalCents * e.bps) / 10000;
    const floored = Math.floor(exact);
    return {
      index,
      memberId: e.memberId,
      bps: e.bps,
      floored,
      fraction: exact - floored,
    };
  });

  const flooredSum = rawShares.reduce((sum, s) => sum + s.floored, 0);
  let remainderCents = Math.round((totalCents * totalBps) / 10000) - flooredSum;

  const sortedByFraction = [...rawShares].sort((a, b) => {
    if (b.fraction !== a.fraction) return b.fraction - a.fraction;
    return a.index - b.index;
  });

  const bonusByIndex = new Map<number, number>();
  for (let i = 0; i < sortedByFraction.length && remainderCents > 0; i++) {
    const item = sortedByFraction[i];
    if (item) {
      bonusByIndex.set(item.index, 1);
      remainderCents--;
    }
  }

  const splits: ExpenseSplit[] = rawShares.map((s) => ({
    memberId: s.memberId,
    amountCents: s.floored + (bonusByIndex.get(s.index) ?? 0),
    percentageBps: s.bps,
  }));

  const allocatedCents = splits.reduce((sum, s) => sum + s.amountCents, 0);
  const valid = totalBps === 10000;

  return {
    valid,
    splits,
    error: valid ? undefined : 'Percentages must total exactly 100.00%.',
    allocatedCents,
    remainingCents: totalCents - allocatedCents,
    allocatedBps: totalBps,
    remainingBps,
  };
}

/**
 * Validates and builds splits for exact cent amounts.
 */
export function calculateExactSplits(
  totalCents: number,
  entries: Array<{ memberId: string; amountCents: number }>
): SplitCalculationResult {
  if (entries.length === 0) {
    return {
      valid: false,
      splits: [],
      error: 'Select at least one member to split with.',
      allocatedCents: 0,
      remainingCents: totalCents,
    };
  }

  if (entries.some((e) => !Number.isFinite(e.amountCents) || e.amountCents < 0)) {
    return {
      valid: false,
      splits: entries.map((e) => ({ memberId: e.memberId, amountCents: Math.max(0, Math.round(e.amountCents || 0)) })),
      error: 'Exact amounts cannot be negative.',
      allocatedCents: 0,
      remainingCents: totalCents,
    };
  }

  const splits: ExpenseSplit[] = entries.map((e) => ({
    memberId: e.memberId,
    amountCents: Math.round(e.amountCents),
  }));

  const allocatedCents = splits.reduce((sum, s) => sum + s.amountCents, 0);
  const remainingCents = totalCents - allocatedCents;

  if (totalCents <= 0) {
    return {
      valid: false,
      splits,
      error: 'Amount must be greater than $0.00.',
      allocatedCents,
      remainingCents,
    };
  }

  const valid = remainingCents === 0;
  return {
    valid,
    splits,
    error: valid ? undefined : 'Exact split amounts must equal the total expense.',
    allocatedCents,
    remainingCents,
  };
}

export function calculateSplits(
  mode: SplitMode,
  totalCents: number,
  memberIds: string[],
  percentByMember: Record<string, number>,
  exactCentsByMember: Record<string, number>
): SplitCalculationResult {
  switch (mode) {
    case 'equal':
      return calculateEqualSplits(totalCents, memberIds);
    case 'percentage':
      return calculatePercentageSplits(
        totalCents,
        memberIds.map((memberId) => ({
          memberId,
          percent: percentByMember[memberId] ?? 0,
        }))
      );
    case 'exact':
      return calculateExactSplits(
        totalCents,
        memberIds.map((memberId) => ({
          memberId,
          amountCents: exactCentsByMember[memberId] ?? 0,
        }))
      );
  }
}
