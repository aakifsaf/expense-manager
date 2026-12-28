import type { Expense, Member, MemberBalance, SettlementTransfer } from './types';

/**
 * Computes paid, owed, and net balance (in integer cents) for every member.
 * Invariant: sum(netCents) === 0 across all members (assuming valid expenses).
 */
export function calculateMemberBalances(
  expenses: Expense[],
  members: Member[]
): MemberBalance[] {
  const paidMap = new Map<string, number>();
  const owedMap = new Map<string, number>();
  const nameMap = new Map<string, string>();

  for (const m of members) {
    paidMap.set(m.id, 0);
    owedMap.set(m.id, 0);
    nameMap.set(m.id, m.name);
  }

  for (const expense of expenses) {
    paidMap.set(expense.payerId, (paidMap.get(expense.payerId) ?? 0) + expense.amountCents);
    for (const split of expense.splits) {
      owedMap.set(split.memberId, (owedMap.get(split.memberId) ?? 0) + split.amountCents);
    }
  }

  const allIds = new Set<string>([...paidMap.keys(), ...owedMap.keys()]);
  const balances: MemberBalance[] = [];

  for (const memberId of allIds) {
    const paidCents = paidMap.get(memberId) ?? 0;
    const owedCents = owedMap.get(memberId) ?? 0;
    balances.push({
      memberId,
      memberName: nameMap.get(memberId) ?? memberId,
      paidCents,
      owedCents,
      netCents: paidCents - owedCents,
    });
  }

  return balances;
}

/**
 * Computes a minimal list of settlement transfers using a greedy largest-creditor
 * / largest-debtor matching algorithm.
 * Guaranteed to produce at most N - 1 transfers for N members with non-zero balances.
 */
export function computeSettleUpPlan(balances: MemberBalance[]): SettlementTransfer[] {
  const creditors: Array<{ memberId: string; amount: number }> = [];
  const debtors: Array<{ memberId: string; amount: number }> = [];

  for (const b of balances) {
    if (b.netCents > 0) {
      creditors.push({ memberId: b.memberId, amount: b.netCents });
    } else if (b.netCents < 0) {
      debtors.push({ memberId: b.memberId, amount: Math.abs(b.netCents) });
    }
  }

  const transfers: SettlementTransfer[] = [];

  while (creditors.length > 0 && debtors.length > 0) {
    creditors.sort((a, b) => b.amount - a.amount);
    debtors.sort((a, b) => b.amount - a.amount);

    const creditor = creditors[0];
    const debtor = debtors[0];
    if (!creditor || !debtor) break;

    const transferAmount = Math.min(creditor.amount, debtor.amount);
    if (transferAmount <= 0) break;

    transfers.push({
      fromMemberId: debtor.memberId,
      toMemberId: creditor.memberId,
      amountCents: transferAmount,
    });

    creditor.amount -= transferAmount;
    debtor.amount -= transferAmount;

    if (creditor.amount === 0) creditors.shift();
    if (debtor.amount === 0) debtors.shift();
  }

  return transfers;
}
