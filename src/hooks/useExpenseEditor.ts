import { useMemo, useState } from 'react';
import { getFieldVisibilityMap } from '../domain/conditionalEngine';
import {
  centsToInputString,
  formatCents,
  parseDollarsToCents,
} from '../domain/currency';
import { calculateSplits } from '../domain/splitCalculator';
import type {
  CurrencyCode,
  CustomFieldSchema,
  Expense,
  Member,
  SplitMode,
} from '../domain/types';

interface UseExpenseEditorOptions {
  schema: CustomFieldSchema[];
  members: Member[];
  currency: CurrencyCode;
  initialExpense?: Expense;
}

export function useExpenseEditor({
  schema,
  members,
  currency,
  initialExpense,
}: UseExpenseEditorOptions) {
  const [title, setTitle] = useState(() => initialExpense?.title ?? '');
  const [amountInput, setAmountInput] = useState(() =>
    initialExpense ? centsToInputString(initialExpense.amountCents, currency) : ''
  );
  const [rawPayerId, setPayerId] = useState(
    () => initialExpense?.payerId ?? members[0]?.id ?? ''
  );
  const [rawSelectedMemberIds, setSelectedMemberIds] = useState<string[]>(() =>
    initialExpense ? initialExpense.memberIds : members.map((m) => m.id)
  );
  const [splitMode, setSplitMode] = useState<SplitMode>(
    () => initialExpense?.splitMode ?? 'equal'
  );

  const [percentInputs, setPercentInputs] = useState<Record<string, string>>(() => {
    if (!initialExpense) return {};
    const init: Record<string, string> = {};
    for (const s of initialExpense.splits) {
      if (s.percentageBps !== undefined) {
        init[s.memberId] = (s.percentageBps / 100).toFixed(2);
      }
    }
    return init;
  });

  const [exactInputs, setExactInputs] = useState<Record<string, string>>(() => {
    if (!initialExpense) return {};
    const init: Record<string, string> = {};
    for (const s of initialExpense.splits) {
      init[s.memberId] = centsToInputString(s.amountCents, currency);
    }
    return init;
  });

  const [customValues, setCustomValues] = useState<Record<string, string | number>>(
    () => initialExpense?.customValues ?? {}
  );
  const [errors, setErrors] = useState<Record<string, string>>({});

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

  const validateAndBuildExpense = (): Expense | null => {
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
      return null;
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

    return {
      id:
        initialExpense?.id ??
        `exp_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      title: title.trim(),
      amountCents: totalCents,
      payerId,
      memberIds: [...selectedMemberIds],
      splitMode,
      splits: splitResult.splits,
      customValues: cleanedCustomValues,
      createdAt: initialExpense?.createdAt ?? Date.now(),
    };
  };

  const resetForm = () => {
    setTitle('');
    setAmountInput('');
    setCustomValues({});
    setPercentInputs({});
    setExactInputs({});
    setErrors({});
  };

  return {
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
  };
}
