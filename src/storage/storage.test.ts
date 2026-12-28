import { beforeEach, describe, expect, it } from 'vitest';
import {
  DEFAULT_FORM_SCHEMA,
  DEFAULT_MEMBERS,
  loadCurrency,
  loadFormSchema,
  loadMembers,
  saveCurrency,
  saveFormSchema,
  saveMembers,
} from './localStorageAdapter';
import {
  addExpense,
  bulkInsertExpenses,
  clearAllExpenses,
  deleteExpense,
  getAllExpenses,
  updateExpense,
} from './indexedDbAdapter';
import type { CustomFieldSchema, Expense } from '../domain/types';

describe('storage adapters', () => {
  beforeEach(async () => {
    window.localStorage.clear();
    await clearAllExpenses();
  });

  it('seeds default form schema and members when localStorage is empty', () => {
    const schema = loadFormSchema();
    const members = loadMembers();
    expect(schema).toEqual(DEFAULT_FORM_SCHEMA);
    expect(members).toEqual(DEFAULT_MEMBERS);
  });

  it('persists and reloads custom form schema and members', () => {
    const customSchema: CustomFieldSchema[] = [
      { id: 'fld_1', label: 'Project', type: 'text', required: true, order: 0 },
    ];
    saveFormSchema(customSchema);
    saveMembers([{ id: 'm1', name: 'Zoe' }]);

    expect(loadFormSchema()).toEqual(customSchema);
    expect(loadMembers()).toEqual([{ id: 'm1', name: 'Zoe' }]);
  });

  it('handles malformed localStorage gracefully', () => {
    window.localStorage.setItem('em_form_schema_v1', '{broken json');
    expect(loadFormSchema()).toEqual(DEFAULT_FORM_SCHEMA);
  });

  it('persists and validates workspace currency', () => {
    expect(loadCurrency()).toBe('USD');
    saveCurrency('JPY');
    expect(loadCurrency()).toBe('JPY');
    window.localStorage.setItem('em_currency_v1', 'INVALID');
    expect(loadCurrency()).toBe('USD');
  });

  it('persists, bulk inserts, and clears expenses in IndexedDB', async () => {
    const exp: Expense = {
      id: 'e1',
      title: 'Coffee',
      amountCents: 500,
      payerId: 'mem_alice',
      memberIds: ['mem_alice', 'mem_bob'],
      splitMode: 'equal',
      splits: [
        { memberId: 'mem_alice', amountCents: 250 },
        { memberId: 'mem_bob', amountCents: 250 },
      ],
      customValues: { fld_category: 'Food' },
      createdAt: 1000,
    };

    await addExpense(exp);
    const loaded = await getAllExpenses();
    expect(loaded).toHaveLength(1);
    expect(loaded[0]?.title).toBe('Coffee');

    await updateExpense({ ...exp, title: 'Espresso', amountCents: 650 });
    const updated = await getAllExpenses();
    expect(updated[0]?.title).toBe('Espresso');
    expect(updated[0]?.amountCents).toBe(650);

    await deleteExpense('e1');
    expect(await getAllExpenses()).toHaveLength(0);

    await addExpense(exp);

    const batch: Expense[] = Array.from({ length: 100 }, (_, i) => ({
      ...exp,
      id: `b_${i}`,
      title: `Batch ${i}`,
      createdAt: 2000 + i,
    }));
    await bulkInsertExpenses(batch);
    const afterBulk = await getAllExpenses();
    expect(afterBulk).toHaveLength(101);

    await clearAllExpenses();
    expect(await getAllExpenses()).toHaveLength(0);
  });
});
