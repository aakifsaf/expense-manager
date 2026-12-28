import { useMemo, useState, type FormEvent } from 'react';
import { getFieldVisibilityMap } from '../../domain/conditionalEngine';
import {
  centsToInputString,
  formatCents,
  getCurrencyConfig,
  parseDollarsToCents,
} from '../../domain/currency';
import { calculateSplits } from '../../domain/splitCalculator';
import type {
  CurrencyCode,
  CustomFieldSchema,
  Expense,
  Member,
  SplitMode,
} from '../../domain/types';
import { Button } from '../ui/Button';
import { Card } from '../ui/Card';
import { Input } from '../ui/Input';
import { Select } from '../ui/Select';
import { DynamicCustomFields } from './DynamicCustomFields';
import styles from './ExpenseFormPanel.module.css';
import { SplitConfigurator } from './SplitConfigurator';

interface ExpenseFormPanelProps {
  schema: CustomFieldSchema[];
  members: Member[];
  currency?: CurrencyCode;
  onAddExpense: (expense: Expense) => Promise<void>;
  onSuccessToast: (message: string) => void;
  onErrorToast?: (message: string) => void;
}

export function ExpenseFormPanel({
  schema,
  members,
  currency = 'USD',
  onAddExpense,
  onSuccessToast,
  onErrorToast,
}: ExpenseFormPanelProps) {
  const currencyCfg = getCurrencyConfig(currency);
  const [title, setTitle] = useState('');
  const [amountInput, setAmountInput] = useState('');
  const [rawPayerId, setPayerId] = useState(() => members[0]?.id ?? '');
  const [rawSelectedMemberIds, setSelectedMemberIds] = useState<string[]>(() =>
    members.map((m) => m.id)
  );
  const [splitMode, setSplitMode] = useState<SplitMode>('equal');
  const [percentInputs, setPercentInputs] = useState<Record<string, string>>({});
  const [exactInputs, setExactInputs] = useState<Record<string, string>>({});
  const [customValues, setCustomValues] = useState<Record<string, string | number>>({});
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [submitting, setSubmitting] = useState(false);

  const payerId = useMemo(
    () => (members.some((m) => m.id === rawPayerId) ? rawPayerId : (members[0]?.id ?? '')),
    [members, rawPayerId]
  );

  const selectedMemberIds = useMemo(() => {
    const valid = rawSelectedMemberIds.filter((id) => members.some((m) => m.id === id));
    return valid.length > 0 ? valid : members.map((m) => m.id);
  }, [rawSelectedMemberIds, members]);

  const visibilityMap = useMemo(
    () => getFieldVisibilityMap(schema, customValues),
    [schema, customValues]
  );

  const totalCents = useMemo(
    () => parseDollarsToCents(amountInput, { currencyCode: currency }) ?? 0,
    [amountInput, currency]
  );

  const percentNumbers = useMemo(() => {
    const out: Record<string, number> = {};
    for (const id of selectedMemberIds) {
      const num = Number(percentInputs[id] ?? 0);
      out[id] = Number.isFinite(num) ? num : 0;
    }
    return out;
  }, [selectedMemberIds, percentInputs]);

  const exactCentsNumbers = useMemo(() => {
    const out: Record<string, number> = {};
    for (const id of selectedMemberIds) {
      out[id] =
        parseDollarsToCents(exactInputs[id] ?? '0', {
          allowZero: true,
          currencyCode: currency,
        }) ?? 0;
    }
    return out;
  }, [selectedMemberIds, exactInputs, currency]);

  const splitResult = useMemo(
    () =>
      calculateSplits(
        splitMode,
        totalCents,
        selectedMemberIds,
        percentNumbers,
        exactCentsNumbers
      ),
    [splitMode, totalCents, selectedMemberIds, percentNumbers, exactCentsNumbers]
  );

  const toggleMember = (id: string) => {
    setSelectedMemberIds((prev) =>
      prev.includes(id) ? prev.filter((m) => m !== id) : [...prev, id]
    );
    setErrors((prev) => ({ ...prev, members: '' }));
  };

  const handleEqualizePercentages = () => {
    if (selectedMemberIds.length === 0) return;
    const count = selectedMemberIds.length;
    const base = Math.floor(10000 / count);
    const rem = 10000 % count;
    const next: Record<string, string> = {};
    selectedMemberIds.forEach((id, idx) => {
      const bps = idx < rem ? base + 1 : base;
      next[id] = (bps / 100).toFixed(2);
    });
    setPercentInputs(next);
  };

  const handleChangeMode = (mode: SplitMode) => {
    setSplitMode(mode);
    setErrors((p) => ({ ...p, split: '' }));
    if (
      mode === 'percentage' &&
      selectedMemberIds.length > 0 &&
      selectedMemberIds.every((id) => !percentInputs[id])
    ) {
      handleEqualizePercentages();
    }
  };

  const handleAutoFillExact = () => {
    if (selectedMemberIds.length === 0 || totalCents <= 0) return;
    const lastId = selectedMemberIds[selectedMemberIds.length - 1]!;
    const othersSum = selectedMemberIds
      .slice(0, -1)
      .reduce((sum, id) => sum + (exactCentsNumbers[id] ?? 0), 0);
    const rem = Math.max(0, totalCents - othersSum);
    setExactInputs((prev) => ({
      ...prev,
      [lastId]: centsToInputString(rem, currency),
    }));
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const nextErrors: Record<string, string> = {};

    if (!title.trim()) nextErrors['title'] = 'Title is required.';
    if (totalCents <= 0) {
      nextErrors['amount'] = `Enter a valid amount greater than ${formatCents(0, currency)}.`;
    }
    if (!payerId) nextErrors['payer'] = 'Select a payer.';
    if (selectedMemberIds.length === 0) nextErrors['members'] = 'Select at least 1 member.';
    if (!splitResult.valid && splitResult.error) nextErrors['split'] = splitResult.error;

    for (const field of schema) {
      if (!visibilityMap[field.id]) continue;
      if (field.required) {
        const val = customValues[field.id];
        if (val === undefined || String(val).trim() === '') {
          nextErrors[`custom_${field.id}`] = `${field.label} is required.`;
        }
      }
    }

    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors);
      return;
    }

    const cleanedCustomValues: Record<string, string | number> = {};
    for (const field of schema) {
      if (!visibilityMap[field.id]) continue;
      const val = customValues[field.id];
      if (val !== undefined && String(val).trim() !== '') {
        cleanedCustomValues[field.id] =
          field.type === 'number' ? Number(val) : String(val).trim();
      }
    }

    const expense: Expense = {
      id: `exp_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      title: title.trim(),
      amountCents: totalCents,
      payerId,
      memberIds: [...selectedMemberIds],
      splitMode,
      splits: splitResult.splits,
      customValues: cleanedCustomValues,
      createdAt: Date.now(),
    };

    setSubmitting(true);
    try {
      await onAddExpense(expense);
      setTitle('');
      setAmountInput('');
      setCustomValues({});
      setPercentInputs({});
      setExactInputs({});
      setErrors({});
      onSuccessToast(
        `Added "${expense.title}" (${formatCents(expense.amountCents, currency)})`
      );
    } catch {
      onErrorToast?.('Failed to save expense to browser storage.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Card>
      <form className={styles.panel} onSubmit={handleSubmit} noValidate>
        <div className={styles.headerRow}>
          <h2 className={styles.title}>Add Expense</h2>
        </div>

        <Input
          label="Title"
          required
          placeholder="e.g., Hotel Marriott, Team Dinner"
          value={title}
          error={errors['title']}
          onChange={(e) => {
            setTitle(e.target.value);
            setErrors((p) => ({ ...p, title: '' }));
          }}
        />

        <div className={styles.row2}>
          <Input
            label={`Amount (${currencyCfg.symbol})`}
            type="number"
            step={currencyCfg.decimals === 0 ? '1' : '0.01'}
            min={currencyCfg.decimals === 0 ? '1' : '0.01'}
            required
            placeholder={currencyCfg.decimals === 0 ? '0' : '0.00'}
            value={amountInput}
            error={errors['amount']}
            onChange={(e) => {
              setAmountInput(e.target.value);
              setErrors((p) => ({ ...p, amount: '', split: '' }));
            }}
          />

          <Select
            label="Paid By"
            required
            value={payerId}
            error={errors['payer']}
            onChange={(e) => setPayerId(e.target.value)}
          >
            {members.map((m) => (
              <option key={m.id} value={m.id}>
                {m.name}
              </option>
            ))}
          </Select>
        </div>

        <DynamicCustomFields
          schema={schema}
          visibilityMap={visibilityMap}
          customValues={customValues}
          errors={errors}
          onChangeValue={(fieldId, value) => {
            setCustomValues((p) => ({ ...p, [fieldId]: value }));
            setErrors((p) => ({ ...p, [`custom_${fieldId}`]: '' }));
          }}
        />

        <SplitConfigurator
          members={members}
          selectedMemberIds={selectedMemberIds}
          splitMode={splitMode}
          currency={currency}
          totalCents={totalCents}
          splitResult={splitResult}
          percentInputs={percentInputs}
          exactInputs={exactInputs}
          membersError={errors['members']}
          splitError={errors['split']}
          onToggleMember={toggleMember}
          onChangeMode={handleChangeMode}
          onChangePercent={(id, val) => {
            setPercentInputs((p) => ({ ...p, [id]: val }));
            setErrors((p) => ({ ...p, split: '' }));
          }}
          onChangeExact={(id, val) => {
            setExactInputs((p) => ({ ...p, [id]: val }));
            setErrors((p) => ({ ...p, split: '' }));
          }}
          onEqualizePercentages={handleEqualizePercentages}
          onAutoFillExact={handleAutoFillExact}
        />

        <Button type="submit" disabled={submitting}>
          {submitting ? 'Saving...' : 'Add Expense'}
        </Button>
      </form>
    </Card>
  );
}
