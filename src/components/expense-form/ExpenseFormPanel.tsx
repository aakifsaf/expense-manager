import { useState, type FormEvent } from 'react';
import { formatCents, getCurrencyConfig } from '../../domain/currency';
import type { CurrencyCode, CustomFieldSchema, Expense, Member } from '../../domain/types';
import { useExpenseEditor } from '../../hooks/useExpenseEditor';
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
  const [submitting, setSubmitting] = useState(false);

  const {
    title,
    setTitle,
    amountInput,
    setAmountInput,
    payerId,
    setPayerId,
    selectedMemberIds,
    splitMode,
    percentInputs,
    setPercentInputs,
    exactInputs,
    setExactInputs,
    customValues,
    setCustomValues,
    errors,
    setErrors,
    visibilityMap,
    totalCents,
    splitResult,
    toggleMember,
    handleEqualizePercentages,
    handleChangeMode,
    handleAutoFillExact,
    validateAndBuildExpense,
    resetForm,
  } = useExpenseEditor({ schema, members, currency });

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const expense = validateAndBuildExpense();
    if (!expense) return;

    setSubmitting(true);
    try {
      await onAddExpense(expense);
      resetForm();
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
