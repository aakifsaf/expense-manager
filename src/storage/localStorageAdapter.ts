import { SUPPORTED_CURRENCIES } from '../domain/currency';
import type { CurrencyCode, CustomFieldSchema, Member } from '../domain/types';

export const SCHEMA_STORAGE_KEY = 'em_form_schema_v1';
export const MEMBERS_STORAGE_KEY = 'em_members_v1';
export const CURRENCY_STORAGE_KEY = 'em_currency_v1';

export const DEFAULT_FORM_SCHEMA: CustomFieldSchema[] = [
  {
    id: 'fld_category',
    label: 'Category',
    type: 'dropdown',
    required: false,
    options: ['Travel', 'Food', 'Utilities', 'Lodging', 'Other'],
    order: 0,
    condition: null,
  },
];

export const DEFAULT_MEMBERS: Member[] = [
  { id: 'mem_alice', name: 'Alice' },
  { id: 'mem_bob', name: 'Bob' },
  { id: 'mem_charlie', name: 'Charlie' },
  { id: 'mem_diana', name: 'Diana' },
];

function safeParseJson<T>(raw: string | null): T | null {
  if (!raw) return null;
  try {
    const parsed: unknown = JSON.parse(raw);
    if (parsed === null || typeof parsed !== 'object') return null;
    return parsed as T;
  } catch {
    return null;
  }
}

function isValidCondition(cond: unknown): boolean {
  if (cond === null || cond === undefined) return true;
  if (typeof cond !== 'object') return false;
  const c = cond as Record<string, unknown>;
  return (
    typeof c['sourceFieldId'] === 'string' &&
    (c['operator'] === 'equals' ||
      c['operator'] === 'not_equals' ||
      c['operator'] === 'contains' ||
      c['operator'] === 'gt' ||
      c['operator'] === 'lt') &&
    typeof c['value'] === 'string'
  );
}

function isValidFieldSchema(item: unknown): item is CustomFieldSchema {
  if (!item || typeof item !== 'object') return false;
  const obj = item as Record<string, unknown>;
  return (
    typeof obj['id'] === 'string' &&
    obj['id'].length > 0 &&
    obj['id'] !== '__proto__' &&
    obj['id'] !== 'constructor' &&
    obj['id'] !== 'prototype' &&
    typeof obj['label'] === 'string' &&
    (obj['type'] === 'text' ||
      obj['type'] === 'number' ||
      obj['type'] === 'date' ||
      obj['type'] === 'dropdown') &&
    typeof obj['required'] === 'boolean' &&
    typeof obj['order'] === 'number' &&
    isValidCondition(obj['condition'])
  );
}

function isValidMember(item: unknown): item is Member {
  if (!item || typeof item !== 'object') return false;
  const obj = item as Record<string, unknown>;
  return (
    typeof obj['id'] === 'string' &&
    obj['id'].length > 0 &&
    typeof obj['name'] === 'string' &&
    obj['name'].trim().length > 0
  );
}

export function loadFormSchema(): CustomFieldSchema[] {
  const raw = window.localStorage.getItem(SCHEMA_STORAGE_KEY);
  if (raw === null) {
    saveFormSchema(DEFAULT_FORM_SCHEMA);
    return DEFAULT_FORM_SCHEMA;
  }

  const parsed = safeParseJson<unknown[]>(raw);
  if (!Array.isArray(parsed)) {
    saveFormSchema(DEFAULT_FORM_SCHEMA);
    return DEFAULT_FORM_SCHEMA;
  }

  return parsed
    .filter(isValidFieldSchema)
    .sort((a, b) => a.order - b.order)
    .map((field, index) => ({ ...field, order: index }));
}

export function saveFormSchema(schema: CustomFieldSchema[]): void {
  const normalized = schema.map((field, index) => ({
    ...field,
    order: index,
  }));
  window.localStorage.setItem(SCHEMA_STORAGE_KEY, JSON.stringify(normalized));
}

export function loadMembers(): Member[] {
  const raw = window.localStorage.getItem(MEMBERS_STORAGE_KEY);
  if (raw === null) {
    saveMembers(DEFAULT_MEMBERS);
    return DEFAULT_MEMBERS;
  }

  const parsed = safeParseJson<unknown[]>(raw);
  if (!Array.isArray(parsed)) {
    saveMembers(DEFAULT_MEMBERS);
    return DEFAULT_MEMBERS;
  }

  const valid = parsed.filter(isValidMember);
  if (valid.length === 0) {
    saveMembers(DEFAULT_MEMBERS);
    return DEFAULT_MEMBERS;
  }
  return valid;
}

export function saveMembers(members: Member[]): void {
  window.localStorage.setItem(MEMBERS_STORAGE_KEY, JSON.stringify(members));
}

export function loadCurrency(): CurrencyCode {
  const raw = window.localStorage.getItem(CURRENCY_STORAGE_KEY);
  if (raw && raw in SUPPORTED_CURRENCIES) {
    return raw as CurrencyCode;
  }
  return 'USD';
}

export function saveCurrency(code: CurrencyCode): void {
  window.localStorage.setItem(CURRENCY_STORAGE_KEY, code);
}
