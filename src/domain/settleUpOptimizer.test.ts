import { describe, expect, it } from 'vitest';
import { calculateEqualSplits } from './splitCalculator';
import { calculateMemberBalances, computeSettleUpPlan } from './settleUpOptimizer';
import type { Expense, Member } from './types';

describe('settleUpOptimizer', () => {
  it('computes net balances and produces <= N-1 transfers that settle all debts', () => {
    const members: Member[] = [
      { id: 'a', name: 'Alice' },
      { id: 'b', name: 'Bob' },
      { id: 'c', name: 'Charlie' },
      { id: 'd', name: 'Diana' },
    ];

    const expenses: Expense[] = [
      {
        id: '1',
        title: 'Dinner',
        amountCents: 12000,
        payerId: 'a',
        memberIds: ['a', 'b', 'c', 'd'],
        splitMode: 'equal',
        splits: calculateEqualSplits(12000, ['a', 'b', 'c', 'd']).splits,
        customValues: {},
        createdAt: 1,
      },
      {
        id: '2',
        title: 'Taxi',
        amountCents: 4000,
        payerId: 'b',
        memberIds: ['a', 'b'],
        splitMode: 'equal',
        splits: calculateEqualSplits(4000, ['a', 'b']).splits,
        customValues: {},
        createdAt: 2,
      },
    ];

    const balances = calculateMemberBalances(expenses, members);
    const totalNet = balances.reduce((sum, b) => sum + b.netCents, 0);
    expect(totalNet).toBe(0);

    const transfers = computeSettleUpPlan(balances);
    expect(transfers.length).toBeLessThanOrEqual(members.length - 1);

    // Apply transfers and verify everyone settles to 0
    const settled = new Map(balances.map((b) => [b.memberId, b.netCents]));
    for (const t of transfers) {
      settled.set(t.fromMemberId, (settled.get(t.fromMemberId) ?? 0) + t.amountCents);
      settled.set(t.toMemberId, (settled.get(t.toMemberId) ?? 0) - t.amountCents);
    }
    for (const val of settled.values()) {
      expect(val).toBe(0);
    }
  });

  it('satisfies <= N-1 and zero-sum invariants across 200 random scenarios', () => {
    for (let trial = 0; trial < 200; trial++) {
      const n = 2 + (trial % 15);
      const members: Member[] = Array.from({ length: n }, (_, i) => ({
        id: `m_${i}`,
        name: `Member ${i}`,
      }));

      const expenses: Expense[] = [];
      const expCount = 1 + (trial % 25);
      for (let e = 0; e < expCount; e++) {
        const amountCents = 100 + ((trial * 97 + e * 53) % 50000);
        const payerId = members[(trial + e) % n]!.id;
        const participants = members
          .filter((_, idx) => (idx + e) % 2 === 0 || idx === 0)
          .map((m) => m.id);
        expenses.push({
          id: `e_${e}`,
          title: `Exp ${e}`,
          amountCents,
          payerId,
          memberIds: participants,
          splitMode: 'equal',
          splits: calculateEqualSplits(amountCents, participants).splits,
          customValues: {},
          createdAt: e,
        });
      }

      const balances = calculateMemberBalances(expenses, members);
      expect(balances.reduce((s, b) => s + b.netCents, 0)).toBe(0);

      const transfers = computeSettleUpPlan(balances);
      expect(transfers.length).toBeLessThanOrEqual(n - 1);

      const settled = new Map(balances.map((b) => [b.memberId, b.netCents]));
      for (const t of transfers) {
        settled.set(t.fromMemberId, (settled.get(t.fromMemberId) ?? 0) + t.amountCents);
        settled.set(t.toMemberId, (settled.get(t.toMemberId) ?? 0) - t.amountCents);
      }
      for (const val of settled.values()) {
        expect(val).toBe(0);
      }
    }
  });
});
