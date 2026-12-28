import { centsToInputString } from './currency';
import type { CurrencyCode, CustomFieldSchema, Expense, Member } from './types';

const FORMULA_TRIGGER_RE = /^\s*[=+\-@\t\r]/;

/**
 * Sanitizes a single CSV cell against spreadsheet formula injection and applies RFC-4180 quoting.
 */
export function sanitizeCsvCell(value: string | number | undefined): string {
  if (value === undefined || value === null) return '';
  let str = String(value);

  if (FORMULA_TRIGGER_RE.test(str)) {
    str = `'${str}`;
  }

  if (str.includes('"') || str.includes(',') || str.includes('\n') || str.includes('\r')) {
    return `"${str.replace(/"/g, '""')}"`;
  }

  return str;
}

/**
 * Builds an RFC-4180 CSV string for the given expenses, members, custom schema, and currency.
 */
export function buildExpensesCsv(
  expenses: Expense[],
  members: Member[],
  schema: CustomFieldSchema[],
  currency: CurrencyCode = 'USD'
): string {
  const memberNameById = new Map<string, string>();
  for (const m of members) memberNameById.set(m.id, m.name);

  const headers = [
    'Title',
    'Amount',
    'Currency',
    'Paid By',
    'Split Mode',
    'Split Breakdown',
    'Date Added',
    ...schema.map((f) => f.label),
  ];

  const lines: string[] = [headers.map(sanitizeCsvCell).join(',')];

  for (const exp of expenses) {
    const payerName = memberNameById.get(exp.payerId) ?? exp.payerId;
    const breakdown = exp.splits
      .map(
        (s) =>
          `${memberNameById.get(s.memberId) ?? s.memberId}: ${centsToInputString(
            s.amountCents,
            currency
          )}`
      )
      .join('; ');
    const dateIso = new Date(exp.createdAt).toISOString();

    const row: Array<string | number | undefined> = [
      exp.title,
      centsToInputString(exp.amountCents, currency),
      currency,
      payerName,
      exp.splitMode,
      breakdown,
      dateIso,
      ...schema.map((f) => exp.customValues[f.id]),
    ];

    lines.push(row.map(sanitizeCsvCell).join(','));
  }

  return lines.join('\r\n');
}
