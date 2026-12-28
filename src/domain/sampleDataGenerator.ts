import { calculateEqualSplits, calculatePercentageSplits } from './splitCalculator';
import type { CustomFieldSchema, Expense, Member, SplitMode } from './types';

const EXPENSE_TITLES = [
  'Team Dinner',
  'Hotel Stay',
  'Airport Taxi',
  'Grocery Run',
  'Train Tickets',
  'Coffee & Pastries',
  'Museum Passes',
  'Car Rental',
  'Gas & Tolls',
  'Airbnb Deposit',
  'Internet & Utilities',
  'Office Supplies',
  'Lunch Meeting',
  'Flight Booking',
  'Concert Tickets',
];

const HOTEL_NAMES = [
  'Grand Hyatt',
  'Marriott Downtown',
  'Hilton Garden',
  'Ace Hotel',
  'The Hoxton',
  'Boutique Inn',
];

const SAMPLE_NOTES = [
  'Group booking',
  'Shared receipt',
  'Reimbursable',
  'Split with roommates',
  'Weekend trip',
  'Client lunch',
];

/**
 * Generates `count` realistic expense records in memory (default 10,000)
 * using the active members and custom field schema.
 */
export function generateSampleExpenses(
  count: number,
  members: Member[],
  schema: CustomFieldSchema[]
): Expense[] {
  const activeMembers =
    members.length > 0
      ? members
      : [
          { id: 'mem_alice', name: 'Alice' },
          { id: 'mem_bob', name: 'Bob' },
          { id: 'mem_charlie', name: 'Charlie' },
          { id: 'mem_diana', name: 'Diana' },
        ];

  const now = Date.now();
  const oneYearMs = 365 * 24 * 60 * 60 * 1000;
  const expenses: Expense[] = new Array(count);

  for (let i = 0; i < count; i++) {
    const titleBase = EXPENSE_TITLES[i % EXPENSE_TITLES.length] ?? 'Expense';
    const title = `${titleBase} #${i + 1}`;
    const amountCents = 850 + ((i * 733) % 45000); // $8.50 to ~$458.50
    const payer = activeMembers[i % activeMembers.length]!;

    // Pick 2 to all members
    const participantCount = Math.min(activeMembers.length, 2 + (i % activeMembers.length));
    const memberIds: string[] = [];
    for (let m = 0; m < participantCount; m++) {
      memberIds.push(activeMembers[(i + m) % activeMembers.length]!.id);
    }

    const modeRoll = i % 5;
    let splitMode: SplitMode = 'equal';
    let splits = calculateEqualSplits(amountCents, memberIds).splits;

    if (modeRoll === 3 && memberIds.length >= 2) {
      splitMode = 'percentage';
      const firstPct = 60;
      const restPct = Number(((100 - firstPct) / (memberIds.length - 1)).toFixed(2));
      const entries = memberIds.map((memberId, idx) => ({
        memberId,
        percent:
          idx === 0
            ? firstPct
            : idx === memberIds.length - 1
              ? Number((100 - firstPct - restPct * (memberIds.length - 2)).toFixed(2))
              : restPct,
      }));
      splits = calculatePercentageSplits(amountCents, entries).splits;
    } else if (modeRoll === 4 && memberIds.length >= 2) {
      splitMode = 'exact';
      const firstShare = Math.floor(amountCents * 0.55);
      const remaining = amountCents - firstShare;
      const equalRest = calculateEqualSplits(remaining, memberIds.slice(1)).splits;
      splits = [{ memberId: memberIds[0]!, amountCents: firstShare }, ...equalRest];
    }

    const createdAt = now - ((i * 3153600) % oneYearMs);
    const isoDate = new Date(createdAt).toISOString().slice(0, 10);

    const customValues: Record<string, string | number> = {};
    for (const field of schema) {
      if (field.type === 'dropdown' && field.options && field.options.length > 0) {
        customValues[field.id] = field.options[i % field.options.length]!;
      } else if (field.type === 'number') {
        customValues[field.id] = 1 + (i % 10);
      } else if (field.type === 'date') {
        customValues[field.id] = isoDate;
      } else {
        const lower = field.label.toLowerCase();
        if (lower.includes('hotel')) {
          customValues[field.id] = HOTEL_NAMES[i % HOTEL_NAMES.length]!;
        } else {
          customValues[field.id] = SAMPLE_NOTES[i % SAMPLE_NOTES.length]!;
        }
      }
    }

    expenses[i] = {
      id: `sample_${now}_${i}`,
      title,
      amountCents,
      payerId: payer.id,
      memberIds,
      splitMode,
      splits,
      customValues,
      createdAt,
    };
  }

  return expenses;
}
