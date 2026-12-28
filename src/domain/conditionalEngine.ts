import type { ConditionOperator, CustomFieldSchema, FieldCondition } from './types';

/**
 * Evaluates a single condition against current form values.
 */
export function evaluateCondition(
  condition: FieldCondition,
  values: Record<string, string | number | undefined>
): boolean {
  const rawSource = values[condition.sourceFieldId];
  const sourceStr = rawSource === undefined || rawSource === null ? '' : String(rawSource).trim();
  const targetStr = condition.value.trim();

  switch (condition.operator) {
    case 'equals':
      return sourceStr.toLowerCase() === targetStr.toLowerCase();
    case 'not_equals':
      return sourceStr.toLowerCase() !== targetStr.toLowerCase();
    case 'contains':
      return sourceStr.toLowerCase().includes(targetStr.toLowerCase());
    case 'gt': {
      const a = Number(sourceStr);
      const b = Number(targetStr);
      return sourceStr !== '' && targetStr !== '' && Number.isFinite(a) && Number.isFinite(b) && a > b;
    }
    case 'lt': {
      const a = Number(sourceStr);
      const b = Number(targetStr);
      return sourceStr !== '' && targetStr !== '' && Number.isFinite(a) && Number.isFinite(b) && a < b;
    }
    default:
      return true;
  }
}

/**
 * Computes a visibility map for every field in the schema.
 * Enforces cascading visibility: if a source field is hidden, dependent fields are also hidden.
 * Guards against cycles using a visited set.
 */
export function getFieldVisibilityMap(
  schema: CustomFieldSchema[],
  values: Record<string, string | number | undefined>
): Record<string, boolean> {
  const byId = new Map<string, CustomFieldSchema>();
  for (const field of schema) {
    byId.set(field.id, field);
  }

  const memo = new Map<string, boolean>();

  function isVisible(fieldId: string, visiting: Set<string>): boolean {
    const cached = memo.get(fieldId);
    if (cached !== undefined) return cached;

    if (visiting.has(fieldId)) {
      // Cycle guard: fail closed
      return false;
    }

    const field = byId.get(fieldId);
    if (!field) return false;
    if (!field.condition) {
      memo.set(fieldId, true);
      return true;
    }

    visiting.add(fieldId);
    const sourceVisible = isVisible(field.condition.sourceFieldId, visiting);
    visiting.delete(fieldId);

    const visible = sourceVisible && evaluateCondition(field.condition, values);
    memo.set(fieldId, visible);
    return visible;
  }

  const result: Record<string, boolean> = {};
  for (const field of schema) {
    result[field.id] = isVisible(field.id, new Set());
  }
  return result;
}

/**
 * Checks if setting `candidateSourceId` as the condition source for `targetFieldId`
 * would introduce a cycle (e.g., A -> B -> A or A -> A).
 */
export function wouldCreateCycle(
  schema: CustomFieldSchema[],
  targetFieldId: string,
  candidateSourceId: string
): boolean {
  if (!candidateSourceId) return false;
  if (targetFieldId === candidateSourceId) return true;

  const byId = new Map<string, CustomFieldSchema>();
  for (const field of schema) {
    byId.set(field.id, field);
  }

  // Walk upstream from candidateSourceId; if we reach targetFieldId, it's a cycle.
  const visited = new Set<string>();
  let currentId: string | undefined = candidateSourceId;

  while (currentId) {
    if (currentId === targetFieldId) return true;
    if (visited.has(currentId)) return false;
    visited.add(currentId);
    const field = byId.get(currentId);
    currentId = field?.condition?.sourceFieldId;
  }

  return false;
}

export const OPERATOR_LABELS: Record<ConditionOperator, string> = {
  equals: 'equals',
  not_equals: 'does not equal',
  contains: 'contains',
  gt: 'is greater than',
  lt: 'is less than',
};
