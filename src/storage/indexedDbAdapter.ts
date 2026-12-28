import type { Expense } from '../domain/types';

const DB_NAME = 'expense_manager_db';
const DB_VERSION = 1;
const STORE_NAME = 'expenses';

function openDatabase(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = window.indexedDB.open(DB_NAME, DB_VERSION);

    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        const store = db.createObjectStore(STORE_NAME, { keyPath: 'id' });
        store.createIndex('by_createdAt', 'createdAt', { unique: false });
        store.createIndex('by_amountCents', 'amountCents', { unique: false });
        store.createIndex('by_payerId', 'payerId', { unique: false });
      }
    };

    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error('Failed to open IndexedDB'));
  });
}

function isValidExpense(item: unknown): item is Expense {
  if (!item || typeof item !== 'object') return false;
  const obj = item as Record<string, unknown>;
  return (
    typeof obj['id'] === 'string' &&
    typeof obj['title'] === 'string' &&
    typeof obj['amountCents'] === 'number' &&
    Number.isFinite(obj['amountCents']) &&
    typeof obj['payerId'] === 'string' &&
    Array.isArray(obj['memberIds']) &&
    Array.isArray(obj['splits']) &&
    typeof obj['createdAt'] === 'number'
  );
}

export async function getAllExpenses(): Promise<Expense[]> {
  const db = await openDatabase();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readonly');
    const store = tx.objectStore(STORE_NAME);
    const request = store.getAll();

    request.onsuccess = () => {
      const raw = Array.isArray(request.result) ? request.result : [];
      const results = raw.filter(isValidExpense);
      // Newest first by default
      results.sort((a, b) => b.createdAt - a.createdAt);
      resolve(results);
    };
    request.onerror = () => {
      db.close();
      reject(request.error ?? new Error('Failed to read expenses'));
    };
    tx.onerror = () => {
      db.close();
      reject(tx.error ?? new Error('Failed to read expenses'));
    };
    tx.oncomplete = () => db.close();
  });
}

export async function addExpense(expense: Expense): Promise<void> {
  const db = await openDatabase();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    const store = tx.objectStore(STORE_NAME);
    store.put(expense);

    tx.oncomplete = () => {
      db.close();
      resolve();
    };
    tx.onerror = () => {
      db.close();
      reject(tx.error ?? new Error('Failed to add expense'));
    };
  });
}

export async function updateExpense(expense: Expense): Promise<void> {
  return addExpense(expense);
}

export async function deleteExpense(id: string): Promise<void> {
  const db = await openDatabase();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    const store = tx.objectStore(STORE_NAME);
    store.delete(id);

    tx.oncomplete = () => {
      db.close();
      resolve();
    };
    tx.onerror = () => {
      db.close();
      reject(tx.error ?? new Error('Failed to delete expense'));
    };
  });
}

export async function bulkInsertExpenses(expenses: Expense[]): Promise<void> {
  if (expenses.length === 0) return;
  const db = await openDatabase();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    const store = tx.objectStore(STORE_NAME);

    for (let i = 0; i < expenses.length; i++) {
      store.put(expenses[i]);
    }

    tx.oncomplete = () => {
      db.close();
      resolve();
    };
    tx.onerror = () => {
      db.close();
      reject(tx.error ?? new Error('Failed to bulk insert expenses'));
    };
  });
}

export async function clearAllExpenses(): Promise<void> {
  const db = await openDatabase();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    const store = tx.objectStore(STORE_NAME);
    store.clear();

    tx.oncomplete = () => {
      db.close();
      resolve();
    };
    tx.onerror = () => {
      db.close();
      reject(tx.error ?? new Error('Failed to clear expenses'));
    };
  });
}
