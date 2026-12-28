import { useState, type FormEvent } from 'react';
import { getCurrencyConfig } from '../../domain/currency';
import type { CurrencyCode, CustomFieldSchema, Expense, Member } from '../../domain/types';
import { useExpenseEditor } from '../../hooks/useExpenseEditor';
import { DynamicCustomFields } from '../expense-form/DynamicCustomFields';
import styles from '../expense-form/ExpenseFormPanel.module.css';
import { SplitConfigurator } from '../expense-form/SplitConfigurator';
import { Button } from '../ui/Button';
import { Input } from '../ui/Input';
import { Modal } from '../ui/Modal';
import { Select } from '../ui/Select';

interface ExpenseEditModalProps {
  expense: Expense;
  schema: CustomFieldSchema[];
  members: Member[];
  currency: CurrencyCode;
  onClose: () => void;
  onSave: (updated: Expense) => Promise<void>;
}

export function ExpenseEditModal({
  expense,
  schema,
  members,
  currency,
  onClose,
  onSave,
}: ExpenseEditModalProps) {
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
  } = useExpenseEditor({ schema, members, currency, initialExpense: expense });

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const updated = validateAndBuildExpense();
    if (!updated) return;

    setSubmitting(true);
    try {
      await onSave(updated);
      onClose();
    } catch {
      // Error toast is handled by caller; keep modal open so edits are not lost.
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal
      open
      onClose={onClose}
      title={`Edit "${expense.title}"`}
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={submitting}>
            Cancel
          </Button>
          <Button type="submit" form="edit-expense-form" disabled={submitting}>
            {submitting ? 'Saving...' : 'Save Changes'}
          </Button>
        </>
      }
    >
      <form id="edit-expense-form" className={styles.panel} onSubmit={handleSubmit} noValidate>
        <Input
          label="Title"
          required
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
      </form>
    </Modal>
  );
}
