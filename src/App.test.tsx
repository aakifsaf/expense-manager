import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it } from 'vitest';
import { generateSampleExpenses } from './domain/sampleDataGenerator';
import type { CustomFieldSchema, Member } from './domain/types';
import { ExpenseFormPanel } from './components/expense-form/ExpenseFormPanel';
import { ExpenseTableView } from './components/expense-table/ExpenseTableView';
import { clearAllExpenses } from './storage/indexedDbAdapter';

describe('UI integration', () => {
  const members: Member[] = [
    { id: 'm1', name: 'Alice' },
    { id: 'm2', name: 'Bob' },
  ];

  const schema: CustomFieldSchema[] = [
    {
      id: 'fld_cat',
      label: 'Category',
      type: 'dropdown',
      required: false,
      options: ['Travel', 'Food'],
      order: 0,
    },
    {
      id: 'fld_hotel',
      label: 'Hotel Name',
      type: 'text',
      required: true,
      order: 1,
      condition: { sourceFieldId: 'fld_cat', operator: 'equals', value: 'Travel' },
    },
  ];

  beforeEach(async () => {
    window.localStorage.clear();
    await clearAllExpenses();
  });

  it('virtualizes 10,000 rows by rendering only a small visible window in the DOM', () => {
    const tenThousand = generateSampleExpenses(10000, members, schema);

    render(
      <ExpenseTableView
        expenses={tenThousand}
        members={members}
        schema={schema}
        loading={false}
        busy={false}
        onLoadSample={() => {}}
      />
    );

    const grid = screen.getByRole('grid', { name: 'Expenses table' });
    expect(grid).toHaveAttribute('aria-rowcount', '10000');

    // Only ~20-30 data rows + 1 header row should exist in the DOM
    const rows = screen.getAllByRole('row');
    expect(rows.length).toBeGreaterThan(5);
    expect(rows.length).toBeLessThan(45);
  });

  it('shows conditional required field only when triggered and bypasses validation when hidden', async () => {
    const added: unknown[] = [];

    render(
      <ExpenseFormPanel
        schema={schema}
        members={members}
        onAddExpense={async (exp) => {
          added.push(exp);
        }}
        onSuccessToast={() => {}}
      />
    );

    // Hotel Name is initially hidden
    expect(screen.queryByLabelText(/Hotel Name/i)).not.toBeInTheDocument();

    // Switch Category to Travel -> Hotel Name appears
    fireEvent.change(screen.getByLabelText(/Category/i), { target: { value: 'Travel' } });
    expect(screen.getByLabelText(/Hotel Name/i)).toBeInTheDocument();

    // Switch back to Food -> Hotel Name hides and does not block submit
    fireEvent.change(screen.getByLabelText(/Category/i), { target: { value: 'Food' } });
    expect(screen.queryByLabelText(/Hotel Name/i)).not.toBeInTheDocument();

    fireEvent.change(screen.getByLabelText(/Title/i), { target: { value: 'Lunch' } });
    fireEvent.change(screen.getByLabelText(/Amount/i), { target: { value: '24.00' } });
    fireEvent.click(screen.getByRole('button', { name: 'Add Expense' }));

    await waitFor(() => {
      expect(added).toHaveLength(1);
    });
  });
});
