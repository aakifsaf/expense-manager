import { useMemo, useState } from 'react';
import { buildExpensesCsv } from '../../domain/csvExporter';
import { formatCents } from '../../domain/currency';
import type {
  CurrencyCode,
  CustomFieldSchema,
  Expense,
  Member,
  SortConfig,
} from '../../domain/types';
import { useDebounce } from '../../hooks/useDebounce';
import { useTableSortFilter } from '../../hooks/useTableSortFilter';
import { useVirtualScroll } from '../../hooks/useVirtualScroll';
import { Badge } from '../ui/Badge';
import { Button } from '../ui/Button';
import { Card } from '../ui/Card';
import { Modal } from '../ui/Modal';
import { ExpenseEditModal } from './ExpenseEditModal';
import styles from './ExpenseTableView.module.css';

const ROW_HEIGHT = 44;
const dateFormatter = new Intl.DateTimeFormat();

interface ColumnDef {
  id: string;
  label: string;
  width: number;
  align?: 'left' | 'right';
  isStickyFirst?: boolean;
}

interface ExpenseTableViewProps {
  expenses: Expense[];
  members: Member[];
  schema: CustomFieldSchema[];
  currency?: CurrencyCode;
  loading: boolean;
  busy: boolean;
  onLoadSample: () => void;
  onUpdateExpense?: (expense: Expense) => Promise<void>;
  onDeleteExpense?: (id: string) => Promise<void>;
  onToast?: (message: string, tone?: 'success' | 'error' | 'info') => void;
}

export function ExpenseTableView({
  expenses,
  members,
  schema,
  currency = 'USD',
  loading,
  busy,
  onLoadSample,
  onUpdateExpense,
  onDeleteExpense,
  onToast,
}: ExpenseTableViewProps) {
  const [searchInput, setSearchInput] = useState('');
  const debouncedSearch = useDebounce(searchInput, 150);
  const [sortConfig, setSortConfig] = useState<SortConfig>({
    columnId: 'createdAt',
    direction: null,
  });
  const [selectedExpense, setSelectedExpense] = useState<Expense | null>(null);
  const [editingExpense, setEditingExpense] = useState<Expense | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const memberNameById = useMemo(() => {
    const map = new Map<string, string>();
    for (const m of members) map.set(m.id, m.name);
    return map;
  }, [members]);

  const columns = useMemo<ColumnDef[]>(() => {
    const base: ColumnDef[] = [
      { id: 'title', label: 'Title', width: 200, isStickyFirst: true },
      { id: 'amountCents', label: 'Amount', width: 115, align: 'right' },
      { id: 'payerId', label: 'Paid By', width: 120 },
      { id: 'splitMode', label: 'Split', width: 110 },
      { id: 'createdAt', label: 'Date Added', width: 125 },
    ];
    const customCols: ColumnDef[] = schema.map((f) => ({
      id: f.id,
      label: f.label,
      width: f.type === 'number' ? 110 : 150,
      align: f.type === 'number' ? 'right' : 'left',
    }));
    return [...base, ...customCols];
  }, [schema]);

  const processedRows = useTableSortFilter(
    expenses,
    members,
    schema,
    debouncedSearch,
    sortConfig
  );

  const {
    containerRef,
    startIndex,
    endIndex,
    totalHeight,
    offsetY,
    handleScroll,
    scrollToTop,
  } = useVirtualScroll({
    totalCount: processedRows.length,
    rowHeight: ROW_HEIGHT,
    overscan: 8,
  });

  const visibleRows = useMemo(
    () => processedRows.slice(startIndex, endIndex),
    [processedRows, startIndex, endIndex]
  );

  const handleSort = (columnId: string) => {
    setSortConfig((prev) => {
      if (prev.columnId !== columnId) {
        return { columnId, direction: 'asc' };
      }
      if (prev.direction === 'asc') return { columnId, direction: 'desc' };
      if (prev.direction === 'desc') return { columnId, direction: null };
      return { columnId, direction: 'asc' };
    });
    scrollToTop();
  };

  const getSortIcon = (columnId: string) => {
    if (sortConfig.columnId !== columnId || !sortConfig.direction) return '↕';
    return sortConfig.direction === 'asc' ? '▲' : '▼';
  };

  const getAriaSort = (
    columnId: string
  ): 'ascending' | 'descending' | 'none' => {
    if (sortConfig.columnId !== columnId || !sortConfig.direction) return 'none';
    return sortConfig.direction === 'asc' ? 'ascending' : 'descending';
  };

  const handleExportCsv = () => {
    if (processedRows.length === 0) return;
    const csv = buildExpensesCsv(processedRows, members, schema, currency);
    const blob = new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `expenses-${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    onToast?.(
      `Exported ${processedRows.length.toLocaleString()} expenses to CSV`,
      'success'
    );
  };

  const closeDetailModal = () => {
    setSelectedExpense(null);
    setConfirmDelete(false);
  };

  const handleDeleteSelected = async () => {
    if (!selectedExpense || !onDeleteExpense) return;
    setDeleting(true);
    try {
      await onDeleteExpense(selectedExpense.id);
      onToast?.(`Deleted "${selectedExpense.title}"`, 'info');
      closeDetailModal();
    } catch {
      onToast?.('Failed to delete expense.', 'error');
    } finally {
      setDeleting(false);
    }
  };

  return (
    <Card padded={false} className={styles.wrapper}>
      <div className={styles.toolbar}>
        <div className={styles.searchWrap}>
          <input
            type="search"
            className={styles.searchInput}
            placeholder="Search title, payer, members, or custom fields..."
            aria-label="Search expenses"
            value={searchInput}
            onChange={(e) => {
              setSearchInput(e.target.value);
              scrollToTop();
            }}
          />
          {searchInput && (
            <button
              type="button"
              className={styles.clearSearchBtn}
              aria-label="Clear search"
              onClick={() => {
                setSearchInput('');
                scrollToTop();
              }}
            >
              ×
            </button>
          )}
        </div>

        <div className={styles.metaInfo}>
          <span className="tabular-nums">
            Showing <strong>{processedRows.length.toLocaleString()}</strong> of{' '}
            <strong>{expenses.length.toLocaleString()}</strong> expenses
          </span>
          <Button
            size="sm"
            variant="secondary"
            disabled={processedRows.length === 0}
            onClick={handleExportCsv}
          >
            Export CSV
          </Button>
        </div>
      </div>

      {loading ? (
        <div className={styles.emptyBox}>Loading saved expenses...</div>
      ) : expenses.length === 0 ? (
        <div className={styles.emptyBox}>
          <h3 style={{ margin: 0, color: 'var(--text-primary)' }}>No expenses yet</h3>
          <p style={{ margin: 0, maxWidth: 380 }}>
            Add an expense using the form, or load 10,000 sample records to test instant
            search, sorting, and virtual scrolling.
          </p>
          <div className={styles.emptyActions}>
            <Button onClick={onLoadSample} disabled={busy}>
              {busy ? 'Generating 10,000 rows...' : 'Load 10,000 Sample Expenses'}
            </Button>
          </div>
        </div>
      ) : processedRows.length === 0 ? (
        <div className={styles.emptyBox}>
          <p style={{ margin: 0 }}>
            No expenses match &ldquo;<strong>{debouncedSearch}</strong>&rdquo;.
          </p>
          <Button variant="secondary" onClick={() => setSearchInput('')}>
            Clear Search
          </Button>
        </div>
      ) : (
        <div
          ref={containerRef}
          onScroll={handleScroll}
          className={styles.scrollViewport}
          role="grid"
          aria-rowcount={processedRows.length}
          aria-label="Expenses table"
        >
          <div className={styles.tableContainer}>
            <div className={styles.headerRow} role="row">
              {columns.map((col) => (
                <button
                  key={col.id}
                  type="button"
                  role="columnheader"
                  aria-sort={getAriaSort(col.id)}
                  style={
                    col.isStickyFirst
                      ? { flex: `1 0 ${col.width}px` }
                      : { width: col.width }
                  }
                  className={`${styles.headerCell} ${
                    col.align === 'right' ? styles.headerCellRight : ''
                  } ${col.isStickyFirst ? styles.stickyFirst : ''}`}
                  onClick={() => handleSort(col.id)}
                >
                  <span>{col.label}</span>
                  <span aria-hidden="true" style={{ fontSize: 10, opacity: 0.7 }}>
                    {getSortIcon(col.id)}
                  </span>
                </button>
              ))}
            </div>

            <div className={styles.virtualSpacer} style={{ height: totalHeight }}>
              <div
                className={styles.virtualWindow}
                style={{ transform: `translateY(${offsetY}px)` }}
              >
                {visibleRows.map((exp, idx) => {
                  const rowIndex = startIndex + idx;
                  const payerName = memberNameById.get(exp.payerId) ?? exp.payerId;
                  const dateLabel = dateFormatter.format(exp.createdAt);

                  return (
                    <div
                      key={exp.id}
                      role="row"
                      aria-rowindex={rowIndex + 1}
                      tabIndex={0}
                      className={styles.dataRow}
                      onClick={() => setSelectedExpense(exp)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          setSelectedExpense(exp);
                        } else if (e.key === 'ArrowDown') {
                          e.preventDefault();
                          (e.currentTarget.nextElementSibling as HTMLElement | null)?.focus();
                        } else if (e.key === 'ArrowUp') {
                          e.preventDefault();
                          (e.currentTarget.previousElementSibling as HTMLElement | null)?.focus();
                        }
                      }}
                    >
                      <div
                        role="gridcell"
                        style={{ flex: `1 0 ${columns[0]!.width}px` }}
                        className={`${styles.cell} ${styles.cellTitle} ${styles.stickyFirst}`}
                        title={exp.title}
                      >
                        {exp.title}
                      </div>
                      <div
                        role="gridcell"
                        style={{ width: columns[1]!.width }}
                        className={`${styles.cell} ${styles.cellRight}`}
                      >
                        {formatCents(exp.amountCents, currency)}
                      </div>
                      <div
                        role="gridcell"
                        style={{ width: columns[2]!.width }}
                        className={styles.cell}
                      >
                        {payerName}
                      </div>
                      <div
                        role="gridcell"
                        style={{ width: columns[3]!.width }}
                        className={styles.cell}
                      >
                        <Badge tone="neutral">{exp.splitMode}</Badge>
                      </div>
                      <div
                        role="gridcell"
                        style={{ width: columns[4]!.width }}
                        className={styles.cell}
                      >
                        {dateLabel}
                      </div>
                      {schema.map((field, fIdx) => {
                        const val = exp.customValues[field.id];
                        const col = columns[5 + fIdx]!;
                        const text = val !== undefined && val !== '' ? String(val) : '—';
                        return (
                          <div
                            key={field.id}
                            role="gridcell"
                            style={{ width: col.width }}
                            className={`${styles.cell} ${
                              field.type === 'number' ? styles.cellRight : ''
                            }`}
                            title={text}
                          >
                            {text}
                          </div>
                        );
                      })}
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      )}

      <Modal
        open={Boolean(selectedExpense)}
        onClose={closeDetailModal}
        title={selectedExpense?.title ?? 'Expense Details'}
        footer={
          confirmDelete ? (
            <>
              <Button
                variant="secondary"
                onClick={() => setConfirmDelete(false)}
                disabled={deleting}
              >
                Cancel
              </Button>
              <Button
                variant="danger"
                onClick={handleDeleteSelected}
                disabled={deleting}
              >
                {deleting ? 'Deleting...' : 'Confirm Delete'}
              </Button>
            </>
          ) : (
            <>
              {onDeleteExpense && (
                <Button variant="danger" onClick={() => setConfirmDelete(true)}>
                  Delete
                </Button>
              )}
              {onUpdateExpense && selectedExpense && (
                <Button
                  variant="secondary"
                  onClick={() => {
                    const target = selectedExpense;
                    closeDetailModal();
                    setEditingExpense(target);
                  }}
                >
                  Edit
                </Button>
              )}
              <Button variant="primary" onClick={closeDetailModal}>
                Close
              </Button>
            </>
          )
        }
      >
        {selectedExpense && (
          <div>
            <div className={styles.detailGrid}>
              <div>
                <div className={styles.detailLabel}>Total Amount</div>
                <div className={`${styles.detailValue} tabular-nums`}>
                  {formatCents(selectedExpense.amountCents, currency)}
                </div>
              </div>
              <div>
                <div className={styles.detailLabel}>Paid By</div>
                <div className={styles.detailValue}>
                  {memberNameById.get(selectedExpense.payerId) ?? selectedExpense.payerId}
                </div>
              </div>
              <div>
                <div className={styles.detailLabel}>Split Mode</div>
                <div className={styles.detailValue}>{selectedExpense.splitMode}</div>
              </div>
              <div>
                <div className={styles.detailLabel}>Date</div>
                <div className={styles.detailValue}>
                  {new Date(selectedExpense.createdAt).toLocaleString()}
                </div>
              </div>
            </div>

            {schema.length > 0 && (
              <div style={{ marginBottom: 'var(--space-4)' }}>
                <div className={styles.detailLabel} style={{ marginBottom: 6 }}>
                  Custom Fields
                </div>
                <div className={styles.detailGrid}>
                  {schema.map((f) => (
                    <div key={f.id}>
                      <div className={styles.detailLabel}>{f.label}</div>
                      <div className={styles.detailValue}>
                        {selectedExpense.customValues[f.id] ?? '—'}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <div>
              <div className={styles.detailLabel} style={{ marginBottom: 6 }}>
                Split Breakdown
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                {selectedExpense.splits.map((s) => (
                  <div
                    key={s.memberId}
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      padding: '6px 10px',
                      backgroundColor: 'var(--bg-subtle)',
                      borderRadius: 'var(--radius-sm)',
                    }}
                  >
                    <span>{memberNameById.get(s.memberId) ?? s.memberId}</span>
                    <strong className="tabular-nums">
                      {formatCents(s.amountCents, currency)}
                    </strong>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}
      </Modal>

      {editingExpense && onUpdateExpense && (
        <ExpenseEditModal
          key={editingExpense.id}
          expense={editingExpense}
          schema={schema}
          members={members}
          currency={currency}
          onClose={() => setEditingExpense(null)}
          onSave={async (updated) => {
            try {
              await onUpdateExpense(updated);
              onToast?.(`Updated "${updated.title}"`, 'success');
            } catch (err) {
              onToast?.('Failed to update expense.', 'error');
              throw err;
            }
          }}
        />
      )}
    </Card>
  );
}
