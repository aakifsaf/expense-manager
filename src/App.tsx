import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import styles from './App.module.css';
import { BalancesView } from './components/balances/BalancesView';
import { ExpenseFormPanel } from './components/expense-form/ExpenseFormPanel';
import { ExpenseTableView } from './components/expense-table/ExpenseTableView';
import { FormBuilderView } from './components/form-builder/FormBuilderView';
import { Badge } from './components/ui/Badge';
import { Button } from './components/ui/Button';
import { Modal } from './components/ui/Modal';
import { ToastContainer, type ToastItem } from './components/ui/Toast';
import { CURRENCY_LIST, formatCents } from './domain/currency';
import type { AppTab, CurrencyCode } from './domain/types';
import { useCurrency } from './hooks/useCurrency';
import { useExpenses } from './hooks/useExpenses';
import { useFormSchema } from './hooks/useFormSchema';
import { useMembers } from './hooks/useMembers';

export function App() {
  const [activeTab, setActiveTab] = useState<AppTab>('expenses');
  const [mobileFormOpen, setMobileFormOpen] = useState(true);
  const [clearModalOpen, setClearModalOpen] = useState(false);
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  const { schema, addField, updateField, moveField, deleteField } = useFormSchema();
  const { members, addMember, removeMember } = useMembers();
  const { currency, setCurrency } = useCurrency();
  const toastTimersRef = useRef<number[]>([]);

  useEffect(() => {
    return () => {
      for (const timer of toastTimersRef.current) {
        window.clearTimeout(timer);
      }
    };
  }, []);

  const pushToast = useCallback(
    (message: string, tone: 'success' | 'error' | 'info' = 'info') => {
      const id = `toast_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
      setToasts((prev) => [...prev, { id, message, tone }]);
      const timer = window.setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== id));
        toastTimersRef.current = toastTimersRef.current.filter((t) => t !== timer);
      }, 4000);
      toastTimersRef.current.push(timer);
    },
    []
  );

  const handleStorageError = useCallback(
    (msg: string) => pushToast(`Storage error: ${msg}`, 'error'),
    [pushToast]
  );

  const {
    expenses,
    loading,
    busy,
    addExpense,
    updateExpense,
    deleteExpense,
    loadSampleData,
    clearAll,
  } = useExpenses(handleStorageError);

  const totalSpentCents = useMemo(
    () => expenses.reduce((sum, e) => sum + e.amountCents, 0),
    [expenses]
  );

  const handleLoadSample = async () => {
    try {
      const elapsedMs = await loadSampleData(10000, members, schema);
      pushToast(`Loaded 10,000 sample expenses in ${elapsedMs}ms`, 'success');
    } catch {
      pushToast('Failed to load sample expenses into IndexedDB.', 'error');
    }
  };

  const handleClearAll = async () => {
    try {
      await clearAll();
      setClearModalOpen(false);
      pushToast('Cleared all expense records', 'info');
    } catch {
      pushToast('Failed to clear expense records.', 'error');
    }
  };

  return (
    <div className={styles.appShell}>
      <header className={styles.header}>
        <div className={styles.headerInner}>
          <div className={styles.brand}>
            <div className={styles.logo} aria-hidden="true">
              $
            </div>
            <div>
              <h1 className={styles.brandTitle}>Expense Manager</h1>
              <div className={styles.brandMeta}>
                <span className="tabular-nums">
                  {expenses.length.toLocaleString()} expenses ·{' '}
                  {formatCents(totalSpentCents, currency)} total
                </span>
              </div>
            </div>
          </div>

          <nav className={styles.navTabs} aria-label="Workspace navigation">
            <button
              type="button"
              className={`${styles.navTab} ${activeTab === 'expenses' ? styles.navTabActive : ''}`}
              onClick={() => setActiveTab('expenses')}
            >
              Expenses &amp; Table
            </button>
            <button
              type="button"
              className={`${styles.navTab} ${activeTab === 'builder' ? styles.navTabActive : ''}`}
              onClick={() => setActiveTab('builder')}
            >
              Form Builder{' '}
              <Badge tone="neutral">{schema.length}</Badge>
            </button>
            <button
              type="button"
              className={`${styles.navTab} ${activeTab === 'balances' ? styles.navTabActive : ''}`}
              onClick={() => setActiveTab('balances')}
            >
              Balances &amp; Settle
            </button>
          </nav>

          <div className={styles.headerActions}>
            <select
              aria-label="Workspace currency"
              className={styles.currencySelect}
              value={currency}
              onChange={(e) => setCurrency(e.target.value as CurrencyCode)}
            >
              {CURRENCY_LIST.map((c) => (
                <option key={c.code} value={c.code}>
                  {c.code} ({c.symbol})
                </option>
              ))}
            </select>
            <Button
              size="sm"
              variant="secondary"
              disabled={busy}
              onClick={handleLoadSample}
            >
              {busy ? 'Loading...' : 'Load 10,000 Sample'}
            </Button>
            <Button
              size="sm"
              variant="danger"
              disabled={busy || expenses.length === 0}
              onClick={() => setClearModalOpen(true)}
            >
              Clear All
            </Button>
          </div>
        </div>
      </header>

      <main className={styles.main}>
        <div
          className={`${styles.tabPanel} ${
            activeTab !== 'expenses' ? styles.tabPanelHidden : ''
          }`}
          aria-hidden={activeTab !== 'expenses'}
        >
          <div className={styles.mobileFormToggle}>
            <Button
              variant="secondary"
              onClick={() => setMobileFormOpen((prev) => !prev)}
            >
              {mobileFormOpen ? 'Hide Add Expense Form' : '+ Add New Expense'}
            </Button>
          </div>

          <div className={styles.splitWorkspace}>
            <div
              className={`${styles.formPane} ${
                !mobileFormOpen ? styles.formHiddenOnMobile : ''
              }`}
            >
              <ExpenseFormPanel
                schema={schema}
                members={members}
                currency={currency}
                onAddExpense={addExpense}
                onSuccessToast={(msg) => pushToast(msg, 'success')}
                onErrorToast={(msg) => pushToast(msg, 'error')}
              />
            </div>

            <div className={styles.tablePane}>
              <ExpenseTableView
                expenses={expenses}
                members={members}
                schema={schema}
                currency={currency}
                loading={loading}
                busy={busy}
                onLoadSample={handleLoadSample}
                onUpdateExpense={updateExpense}
                onDeleteExpense={deleteExpense}
                onToast={pushToast}
              />
            </div>
          </div>
        </div>

        {activeTab === 'builder' && (
          <div className={styles.tabPanelScroll}>
            <FormBuilderView
              schema={schema}
              expenses={expenses}
              onAddField={addField}
              onUpdateField={updateField}
              onMoveField={moveField}
              onDeleteField={deleteField}
            />
          </div>
        )}

        {activeTab === 'balances' && (
          <div className={styles.tabPanelScroll}>
            <BalancesView
              members={members}
              expenses={expenses}
              currency={currency}
              onAddMember={addMember}
              onRemoveMember={removeMember}
              onToast={pushToast}
            />
          </div>
        )}
      </main>

      <Modal
        open={clearModalOpen}
        onClose={() => setClearModalOpen(false)}
        title="Clear All Expenses?"
        footer={
          <>
            <Button variant="secondary" onClick={() => setClearModalOpen(false)}>
              Cancel
            </Button>
            <Button variant="danger" onClick={handleClearAll} disabled={busy}>
              Yes, Clear All Data
            </Button>
          </>
        }
      >
        <p style={{ marginTop: 0 }}>
          This will permanently delete all{' '}
          <strong>{expenses.length.toLocaleString()}</strong> stored expense records from
          your browser.
        </p>
        <p style={{ marginBottom: 0, color: 'var(--text-secondary)', fontSize: 'var(--text-xs)' }}>
          Your custom Form Builder fields and group members will be preserved.
        </p>
      </Modal>

      <ToastContainer
        toasts={toasts}
        onDismiss={(id) => setToasts((prev) => prev.filter((t) => t.id !== id))}
      />
    </div>
  );
}

export default App;
