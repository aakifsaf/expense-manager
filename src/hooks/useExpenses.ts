import { useCallback, useEffect, useState } from 'react';
import { generateSampleExpenses } from '../domain/sampleDataGenerator';
import type { CustomFieldSchema, Expense, Member } from '../domain/types';
import {
  addExpense as idbAddExpense,
  bulkInsertExpenses,
  clearAllExpenses as idbClearAllExpenses,
  getAllExpenses,
} from '../storage/indexedDbAdapter';

export function useExpenses(onError?: (message: string) => void) {
  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let active = true;
    getAllExpenses()
      .then((rows) => {
        if (active) {
          setExpenses(rows);
        }
      })
      .catch((err: unknown) => {
        if (active) {
          onError?.(
            err instanceof Error ? err.message : 'Unable to access browser storage.'
          );
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [onError]);

  const addExpense = useCallback(async (expense: Expense) => {
    await idbAddExpense(expense);
    setExpenses((prev) => [expense, ...prev]);
  }, []);

  const loadSampleData = useCallback(
    async (count: number, members: Member[], schema: CustomFieldSchema[]): Promise<number> => {
      setBusy(true);
      const start = performance.now();
      try {
        const samples = generateSampleExpenses(count, members, schema);
        await bulkInsertExpenses(samples);
        const all = await getAllExpenses();
        setExpenses(all);
        return Math.round(performance.now() - start);
      } finally {
        setBusy(false);
      }
    },
    []
  );

  const clearAll = useCallback(async () => {
    setBusy(true);
    try {
      await idbClearAllExpenses();
      setExpenses([]);
    } finally {
      setBusy(false);
    }
  }, []);

  return {
    expenses,
    loading,
    busy,
    addExpense,
    loadSampleData,
    clearAll,
  };
}
