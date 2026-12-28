import { describe, expect, it } from 'vitest';
import { buildExpensesCsv, sanitizeCsvCell } from './csvExporter';
import type { CustomFieldSchema, Expense, Member } from './types';

describe('csvExporter', () => {
  it('escapes commas, quotes, newlines, and neutralizes formula injection', () => {
    expect(sanitizeCsvCell('=SUM(A1:A2)')).toBe("'=SUM(A1:A2)");
    expect(sanitizeCsvCell(' =SUM(A1:A2)')).toBe("' =SUM(A1:A2)");
    expect(sanitizeCsvCell('+cmd|calc')).toBe("'+cmd|calc");
    expect(sanitizeCsvCell('-1+1')).toBe("'-1+1");
    expect(sanitizeCsvCell('@SUM(1,2)')).toBe('"\'@SUM(1,2)"');
    expect(sanitizeCsvCell('Hotel "Grand", Tokyo')).toBe('"Hotel ""Grand"", Tokyo"');
    expect(sanitizeCsvCell(undefined)).toBe('');
  });

  it('builds CSV with standard columns and custom schema columns', () => {
    const members: Member[] = [
      { id: 'm1', name: 'Alice' },
      { id: 'm2', name: 'Bob' },
    ];
    const schema: CustomFieldSchema[] = [
      { id: 'fld_cat', label: 'Category', type: 'dropdown', required: false, order: 0 },
    ];
    const expenses: Expense[] = [
      {
        id: 'e1',
        title: '=Dinner, Team',
        amountCents: 5000,
        payerId: 'm1',
        memberIds: ['m1', 'm2'],
        splitMode: 'equal',
        splits: [
          { memberId: 'm1', amountCents: 2500 },
          { memberId: 'm2', amountCents: 2500 },
        ],
        customValues: { fld_cat: 'Food' },
        createdAt: Date.UTC(2026, 0, 15, 12, 0, 0),
      },
    ];

    const csv = buildExpensesCsv(expenses, members, schema, 'USD');
    const lines = csv.split('\r\n');
    expect(lines).toHaveLength(2);
    expect(lines[0]).toBe(
      'Title,Amount,Currency,Paid By,Split Mode,Split Breakdown,Date Added,Category'
    );
    expect(lines[1]).toContain('"\'=Dinner, Team"');
    expect(lines[1]).toContain(',50.00,USD,Alice,equal,');
    expect(lines[1]).toContain(',Food');
  });
});
