import { useMemo, useState, type FormEvent } from 'react';
import { formatCents } from '../../domain/currency';
import { calculateMemberBalances, computeSettleUpPlan } from '../../domain/settleUpOptimizer';
import type { CurrencyCode, Expense, Member } from '../../domain/types';
import { Badge } from '../ui/Badge';
import { Button } from '../ui/Button';
import { Card } from '../ui/Card';
import { Input } from '../ui/Input';
import styles from './BalancesView.module.css';

interface BalancesViewProps {
  members: Member[];
  expenses: Expense[];
  currency?: CurrencyCode;
  onAddMember: (name: string) => boolean;
  onRemoveMember: (id: string) => void;
  onToast: (message: string, tone?: 'success' | 'error' | 'info') => void;
}

export function BalancesView({
  members,
  expenses,
  currency = 'USD',
  onAddMember,
  onRemoveMember,
  onToast,
}: BalancesViewProps) {
  const [newName, setNewName] = useState('');
  const [memberError, setMemberError] = useState('');

  const balances = useMemo(
    () => calculateMemberBalances(expenses, members),
    [expenses, members]
  );

  const transfers = useMemo(() => computeSettleUpPlan(balances), [balances]);

  const nameById = useMemo(() => {
    const map = new Map<string, string>();
    for (const m of members) map.set(m.id, m.name);
    return map;
  }, [members]);

  const membersWithExpenses = useMemo(() => {
    const used = new Set<string>();
    for (const e of expenses) {
      used.add(e.payerId);
      for (const s of e.splits) used.add(s.memberId);
    }
    return used;
  }, [expenses]);

  const handleAddMember = (e: FormEvent) => {
    e.preventDefault();
    const trimmed = newName.trim();
    if (!trimmed) {
      setMemberError('Enter a member name.');
      return;
    }
    const ok = onAddMember(trimmed);
    if (!ok) {
      setMemberError('A member with that name already exists.');
      return;
    }
    setNewName('');
    setMemberError('');
    onToast(`Added member "${trimmed}"`, 'success');
  };

  const handleCopyPlan = async () => {
    if (transfers.length === 0) return;
    const lines = transfers.map(
      (t) =>
        `${nameById.get(t.fromMemberId) ?? t.fromMemberId} pays ${
          nameById.get(t.toMemberId) ?? t.toMemberId
        }: ${formatCents(t.amountCents, currency)}`
    );
    try {
      await navigator.clipboard.writeText(lines.join('\n'));
      onToast('Settle Up plan copied to clipboard', 'success');
    } catch {
      onToast('Could not access clipboard', 'error');
    }
  };

  return (
    <div className={styles.grid}>
      <Card className={styles.fullSpan}>
        <div className={styles.sectionHeader}>
          <h2 className={styles.sectionTitle}>Group Members ({members.length})</h2>
        </div>

        <form className={styles.memberForm} onSubmit={handleAddMember}>
          <div className={styles.memberFormInput}>
            <Input
              aria-label="New member name"
              placeholder="Add group member (e.g., Sam)..."
              value={newName}
              error={memberError}
              onChange={(e) => {
                setNewName(e.target.value);
                setMemberError('');
              }}
            />
          </div>
          <Button type="submit">+ Add Member</Button>
        </form>

        <div className={styles.memberChips}>
          {members.map((m) => {
            const inUse = membersWithExpenses.has(m.id);
            const isLast = members.length <= 1;
            return (
              <span key={m.id} className={styles.memberPill}>
                <span>{m.name}</span>
                <button
                  type="button"
                  className={styles.removeMemberBtn}
                  disabled={inUse || isLast}
                  title={
                    inUse
                      ? 'Cannot remove member with active expenses'
                      : isLast
                        ? 'At least 1 member is required'
                        : `Remove ${m.name}`
                  }
                  aria-label={`Remove ${m.name}`}
                  onClick={() => onRemoveMember(m.id)}
                >
                  ×
                </button>
              </span>
            );
          })}
        </div>
      </Card>

      <Card>
        <div className={styles.sectionHeader}>
          <h2 className={styles.sectionTitle}>Member Balances</h2>
          <Badge tone="neutral">Sum: {formatCents(0, currency)}</Badge>
        </div>

        <div className={styles.balanceList}>
          {balances.map((b) => (
            <div key={b.memberId} className={styles.balanceCard}>
              <div className={styles.balanceMeta}>
                <span className={styles.balanceName}>{b.memberName}</span>
                <span className={`${styles.balanceSub} tabular-nums`}>
                  Paid {formatCents(b.paidCents, currency)} · Owed{' '}
                  {formatCents(b.owedCents, currency)}
                </span>
              </div>
              <div
                className={`${
                  b.netCents > 0
                    ? styles.netPositive
                    : b.netCents < 0
                      ? styles.netNegative
                      : styles.netNeutral
                } tabular-nums`}
              >
                {b.netCents > 0
                  ? `+${formatCents(b.netCents, currency)}`
                  : formatCents(b.netCents, currency)}
              </div>
            </div>
          ))}
        </div>
      </Card>

      <Card>
        <div className={styles.sectionHeader}>
          <div>
            <h2 className={styles.sectionTitle}>Settle Up Plan</h2>
            <span style={{ fontSize: 'var(--text-xs)', color: 'var(--text-muted)' }}>
              Minimized to at most {Math.max(0, members.length - 1)} transfers
            </span>
          </div>
          {transfers.length > 0 && (
            <Button size="sm" variant="secondary" onClick={handleCopyPlan}>
              Copy Plan
            </Button>
          )}
        </div>

        {transfers.length === 0 ? (
          <div className={styles.emptySettled}>
            All balances are settled! Add an expense to see settlement transfers.
          </div>
        ) : (
          <div className={styles.balanceList}>
            {transfers.map((t, idx) => (
              <div
                key={`${t.fromMemberId}_${t.toMemberId}_${idx}`}
                className={styles.transferCard}
              >
                <div className={styles.transferParties}>
                  <strong>{nameById.get(t.fromMemberId) ?? t.fromMemberId}</strong>
                  <span className={styles.arrow} aria-hidden="true">
                    →
                  </span>
                  <strong>{nameById.get(t.toMemberId) ?? t.toMemberId}</strong>
                </div>
                <Badge tone="primary" className="tabular-nums">
                  {formatCents(t.amountCents, currency)}
                </Badge>
              </div>
            ))}
          </div>
        )}
      </Card>
    </div>
  );
}
