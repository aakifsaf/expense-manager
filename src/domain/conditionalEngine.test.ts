import { describe, expect, it } from 'vitest';
import {
  evaluateCondition,
  getFieldVisibilityMap,
  wouldCreateCycle,
} from './conditionalEngine';
import type { CustomFieldSchema } from './types';

describe('conditionalEngine', () => {
  it('evaluates all supported operators', () => {
    expect(
      evaluateCondition({ sourceFieldId: 'cat', operator: 'equals', value: 'Travel' }, { cat: 'travel' })
    ).toBe(true);
    expect(
      evaluateCondition({ sourceFieldId: 'cat', operator: 'not_equals', value: 'Food' }, { cat: 'Travel' })
    ).toBe(true);
    expect(
      evaluateCondition({ sourceFieldId: 'note', operator: 'contains', value: 'hotel' }, { note: 'Grand Hotel' })
    ).toBe(true);
    expect(
      evaluateCondition({ sourceFieldId: 'nights', operator: 'gt', value: '2' }, { nights: 5 })
    ).toBe(true);
    expect(
      evaluateCondition({ sourceFieldId: 'nights', operator: 'lt', value: '2' }, { nights: 1 })
    ).toBe(true);
  });

  it('enforces cascading visibility when source field is hidden', () => {
    const schema: CustomFieldSchema[] = [
      { id: 'cat', label: 'Category', type: 'dropdown', required: true, options: ['Travel', 'Food'], order: 0 },
      {
        id: 'hotel',
        label: 'Hotel Name',
        type: 'text',
        required: true,
        order: 1,
        condition: { sourceFieldId: 'cat', operator: 'equals', value: 'Travel' },
      },
      {
        id: 'room',
        label: 'Room Number',
        type: 'text',
        required: false,
        order: 2,
        condition: { sourceFieldId: 'hotel', operator: 'not_equals', value: '' },
      },
    ];

    const hiddenMap = getFieldVisibilityMap(schema, { cat: 'Food', hotel: 'Hyatt' });
    expect(hiddenMap).toEqual({ cat: true, hotel: false, room: false });

    const visibleMap = getFieldVisibilityMap(schema, { cat: 'Travel', hotel: 'Hyatt' });
    expect(visibleMap).toEqual({ cat: true, hotel: true, room: true });
  });

  it('detects direct and indirect cycles', () => {
    const schema: CustomFieldSchema[] = [
      {
        id: 'a',
        label: 'A',
        type: 'text',
        required: false,
        order: 0,
        condition: { sourceFieldId: 'b', operator: 'equals', value: 'x' },
      },
      { id: 'b', label: 'B', type: 'text', required: false, order: 1 },
    ];

    expect(wouldCreateCycle(schema, 'a', 'a')).toBe(true);
    expect(wouldCreateCycle(schema, 'b', 'a')).toBe(true);
    expect(wouldCreateCycle(schema, 'b', 'c')).toBe(false);
  });
});
