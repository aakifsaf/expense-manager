import { useMemo } from 'react';
import type { CustomFieldSchema, Expense, Member, SortConfig } from '../domain/types';

const collator = new Intl.Collator(undefined, { sensitivity: 'base' });

export function useTableSortFilter(
  expenses: Expense[],
  members: Member[],
  schema: CustomFieldSchema[],
  searchQuery: string,
  sortConfig: SortConfig
): Expense[] {
  const memberNameById = useMemo(() => {
    const map = new Map<string, string>();
    for (const m of members) map.set(m.id, m.name);
    return map;
  }, [members]);

  // Pre-compute lowercase search strings once per expenses/members/schema change
  const searchIndex = useMemo(() => {
    const map = new Map<string, string>();
    for (const exp of expenses) {
      const payerName = memberNameById.get(exp.payerId) ?? '';
      const participantNames = exp.memberIds
        .map((id) => memberNameById.get(id) ?? '')
        .join(' ');
      const customParts = schema
        .map((f) => String(exp.customValues[f.id] ?? ''))
        .join(' ');
      map.set(
        exp.id,
        `${exp.title} ${payerName} ${participantNames} ${exp.splitMode} ${customParts}`.toLowerCase()
      );
    }
    return map;
  }, [expenses, memberNameById, schema]);

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return expenses;
    return expenses.filter((exp) => (searchIndex.get(exp.id) ?? '').includes(q));
  }, [expenses, searchIndex, searchQuery]);

  const sorted = useMemo(() => {
    if (!sortConfig.direction) return filtered;

    const dir = sortConfig.direction === 'asc' ? 1 : -1;
    const colId = sortConfig.columnId;
    const customField = schema.find((f) => f.id === colId);

    return [...filtered].sort((a, b) => {
      if (colId === 'title') {
        return collator.compare(a.title, b.title) * dir;
      }
      if (colId === 'amountCents') {
        return (a.amountCents - b.amountCents) * dir;
      }
      if (colId === 'payerId') {
        const pa = memberNameById.get(a.payerId) ?? '';
        const pb = memberNameById.get(b.payerId) ?? '';
        return collator.compare(pa, pb) * dir;
      }
      if (colId === 'splitMode') {
        return collator.compare(a.splitMode, b.splitMode) * dir;
      }
      if (colId === 'createdAt') {
        return (a.createdAt - b.createdAt) * dir;
      }

      if (customField) {
        const va = a.customValues[customField.id];
        const vb = b.customValues[customField.id];

        if (customField.type === 'number') {
          const na = va === undefined || va === '' ? -Infinity : Number(va);
          const nb = vb === undefined || vb === '' ? -Infinity : Number(vb);
          return (na - nb) * dir;
        }
        if (customField.type === 'date') {
          const da = va ? Date.parse(String(va)) : 0;
          const db = vb ? Date.parse(String(vb)) : 0;
          return (da - db) * dir;
        }
        return collator.compare(String(va ?? ''), String(vb ?? '')) * dir;
      }

      return 0;
    });
  }, [filtered, sortConfig, schema, memberNameById]);

  return sorted;
}
