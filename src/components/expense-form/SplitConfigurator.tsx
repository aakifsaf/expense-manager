import { formatCents, getCurrencyConfig } from '../../domain/currency';
import type { SplitCalculationResult } from '../../domain/splitCalculator';
import type { CurrencyCode, Member, SplitMode } from '../../domain/types';
import { Button } from '../ui/Button';
import styles from './ExpenseFormPanel.module.css';

interface SplitConfiguratorProps {
  members: Member[];
  selectedMemberIds: string[];
  splitMode: SplitMode;
  currency?: CurrencyCode;
  totalCents: number;
  splitResult: SplitCalculationResult;
  percentInputs: Record<string, string>;
  exactInputs: Record<string, string>;
  membersError?: string;
  splitError?: string;
  onToggleMember: (id: string) => void;
  onChangeMode: (mode: SplitMode) => void;
  onChangePercent: (id: string, value: string) => void;
  onChangeExact: (id: string, value: string) => void;
  onEqualizePercentages: () => void;
  onAutoFillExact: () => void;
}

export function SplitConfigurator({
  members,
  selectedMemberIds,
  splitMode,
  currency = 'USD',
  totalCents,
  splitResult,
  percentInputs,
  exactInputs,
  membersError,
  splitError,
  onToggleMember,
  onChangeMode,
  onChangePercent,
  onChangeExact,
  onEqualizePercentages,
  onAutoFillExact,
}: SplitConfiguratorProps) {
  const currencyCfg = getCurrencyConfig(currency);
  return (
    <div className={styles.section}>
      <h3 className={styles.sectionTitle}>Split Between</h3>
      <div className={styles.memberGrid} role="group" aria-label="Split members">
        {members.map((m) => {
          const selected = selectedMemberIds.includes(m.id);
          return (
            <button
              key={m.id}
              type="button"
              aria-pressed={selected}
              className={`${styles.memberChip} ${selected ? styles.memberChipSelected : ''}`}
              onClick={() => onToggleMember(m.id)}
            >
              <span>{selected ? '✓' : '+'}</span>
              <span>{m.name}</span>
            </button>
          );
        })}
      </div>
      {membersError && (
        <span role="alert" style={{ color: 'var(--status-negative)', fontSize: 'var(--text-xs)' }}>
          {membersError}
        </span>
      )}

      <div className={styles.modeTabs} role="tablist" aria-label="Split mode">
        {(['equal', 'percentage', 'exact'] as SplitMode[]).map((mode) => (
          <button
            key={mode}
            type="button"
            role="tab"
            aria-selected={splitMode === mode}
            className={`${styles.modeTab} ${splitMode === mode ? styles.modeTabActive : ''}`}
            onClick={() => onChangeMode(mode)}
          >
            {mode === 'equal'
              ? 'Equal'
              : mode === 'percentage'
                ? '% Percent'
                : `${currencyCfg.symbol} Exact`}
          </button>
        ))}
      </div>

      {selectedMemberIds.length > 0 && (
        <div className={styles.splitRows}>
          {selectedMemberIds.map((id) => {
            const member = members.find((m) => m.id === id);
            const resolvedSplit = splitResult.splits.find((s) => s.memberId === id);

            return (
              <div key={id} className={styles.splitRow}>
                <span className={styles.splitMemberName}>{member?.name ?? id}</span>
                <div className={styles.splitInputWrap}>
                  {splitMode === 'equal' && (
                    <span className="tabular-nums" style={{ fontWeight: 600 }}>
                      {formatCents(resolvedSplit?.amountCents ?? 0, currency)}
                    </span>
                  )}

                  {splitMode === 'percentage' && (
                    <>
                      <input
                        type="number"
                        step="0.01"
                        min="0"
                        max="100"
                        aria-label={`${member?.name} percentage`}
                        className={styles.splitInput}
                        placeholder="0.00"
                        value={percentInputs[id] ?? ''}
                        onChange={(e) => onChangePercent(id, e.target.value)}
                      />
                      <span style={{ color: 'var(--text-muted)', fontSize: 'var(--text-xs)' }}>
                        % ({formatCents(resolvedSplit?.amountCents ?? 0, currency)})
                      </span>
                    </>
                  )}

                  {splitMode === 'exact' && (
                    <>
                      <span style={{ color: 'var(--text-muted)' }}>{currencyCfg.symbol}</span>
                      <input
                        type="number"
                        step={currencyCfg.decimals === 0 ? '1' : '0.01'}
                        min="0"
                        aria-label={`${member?.name} exact amount`}
                        className={styles.splitInput}
                        placeholder={currencyCfg.decimals === 0 ? '0' : '0.00'}
                        value={exactInputs[id] ?? ''}
                        onChange={(e) => onChangeExact(id, e.target.value)}
                      />
                    </>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {splitMode === 'percentage' && selectedMemberIds.length > 0 && (
        <div
          className={`${styles.allocationBar} ${
            splitResult.remainingBps === 0 ? styles.allocationOk : styles.allocationWarn
          }`}
        >
          <span className="tabular-nums">
            {((splitResult.allocatedBps ?? 0) / 100).toFixed(2)}% / 100.00%
          </span>
          <Button size="sm" variant="ghost" onClick={onEqualizePercentages}>
            Split Equally
          </Button>
        </div>
      )}

      {splitMode === 'exact' && totalCents > 0 && selectedMemberIds.length > 0 && (
        <div
          className={`${styles.allocationBar} ${
            splitResult.remainingCents === 0 ? styles.allocationOk : styles.allocationWarn
          }`}
        >
          <span className="tabular-nums">
            {formatCents(splitResult.allocatedCents, currency)} / {formatCents(totalCents, currency)} (
            {formatCents(splitResult.remainingCents, currency)} left)
          </span>
          <Button size="sm" variant="ghost" onClick={onAutoFillExact}>
            Auto-fill Last
          </Button>
        </div>
      )}

      {splitError && (
        <span role="alert" style={{ color: 'var(--status-negative)', fontSize: 'var(--text-xs)' }}>
          {splitError}
        </span>
      )}
    </div>
  );
}
