import { useMemo, useState } from 'react';
import { getFieldVisibilityMap, OPERATOR_LABELS } from '../../domain/conditionalEngine';
import type { CustomFieldSchema, Expense } from '../../domain/types';
import { Badge } from '../ui/Badge';
import { Button } from '../ui/Button';
import { Card } from '../ui/Card';
import { Input } from '../ui/Input';
import { Modal } from '../ui/Modal';
import { Select } from '../ui/Select';
import { FieldEditorModal } from './FieldEditorModal';
import styles from './FormBuilderView.module.css';

interface FormBuilderViewProps {
  schema: CustomFieldSchema[];
  expenses: Expense[];
  onAddField: (field: Omit<CustomFieldSchema, 'id' | 'order'>) => void;
  onUpdateField: (id: string, patch: Omit<CustomFieldSchema, 'id' | 'order'>) => void;
  onMoveField: (id: string, direction: 'up' | 'down') => void;
  onDeleteField: (id: string) => void;
}

export function FormBuilderView({
  schema,
  expenses,
  onAddField,
  onUpdateField,
  onMoveField,
  onDeleteField,
}: FormBuilderViewProps) {
  const [editorOpen, setEditorOpen] = useState(false);
  const [editingField, setEditingField] = useState<CustomFieldSchema | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<CustomFieldSchema | null>(null);
  const [previewValues, setPreviewValues] = useState<Record<string, string | number>>({});

  const visibilityMap = useMemo(
    () => getFieldVisibilityMap(schema, previewValues),
    [schema, previewValues]
  );

  const labelById = useMemo(() => {
    const map = new Map<string, string>();
    for (const f of schema) map.set(f.id, f.label);
    return map;
  }, [schema]);

  const deleteImpact = useMemo(() => {
    if (!deleteTarget) return { hasData: false, dependentLabels: [] as string[] };
    const hasData = expenses.some(
      (e) =>
        e.customValues[deleteTarget.id] !== undefined &&
        e.customValues[deleteTarget.id] !== ''
    );
    const dependentLabels = schema
      .filter((f) => f.condition?.sourceFieldId === deleteTarget.id)
      .map((f) => f.label);
    return { hasData, dependentLabels };
  }, [deleteTarget, expenses, schema]);

  const handleOpenAdd = () => {
    setEditingField(null);
    setEditorOpen(true);
  };

  const handleOpenEdit = (field: CustomFieldSchema) => {
    setEditingField(field);
    setEditorOpen(true);
  };

  const handleSave = (data: Omit<CustomFieldSchema, 'id' | 'order'>) => {
    if (editingField) {
      onUpdateField(editingField.id, data);
    } else {
      onAddField(data);
    }
  };

  return (
    <div className={styles.layout}>
      <Card>
        <div className={styles.panelHeader}>
          <div>
            <h2 className={styles.panelTitle}>Custom Form Fields</h2>
            <p className={styles.panelSubtitle}>
              Fields appear in both the Expense Form and as columns in the Expense Table.
            </p>
          </div>
          <Button onClick={handleOpenAdd}>+ Add Field</Button>
        </div>

        {schema.length === 0 ? (
          <div className={styles.emptyState}>
            <p>No custom fields yet. Add fields like Category, Hotel Name, or Receipt ID.</p>
            <Button onClick={handleOpenAdd}>+ Add Your First Field</Button>
          </div>
        ) : (
          <div className={styles.fieldList}>
            {schema.map((field, index) => (
              <div key={field.id} className={styles.fieldItem}>
                <div className={styles.fieldInfo}>
                  <div className={styles.fieldTitleRow}>
                    <span className={styles.fieldLabel}>{field.label}</span>
                    <Badge tone="primary">{field.type}</Badge>
                    {field.required && <Badge tone="warning">Required</Badge>}
                    {field.condition && <Badge tone="neutral">Conditional</Badge>}
                  </div>
                  {field.type === 'dropdown' && field.options && (
                    <span className={styles.conditionText}>
                      Options: {field.options.join(', ')}
                    </span>
                  )}
                  {field.condition && (
                    <span className={styles.conditionText}>
                      Show when <strong>{labelById.get(field.condition.sourceFieldId) ?? 'Field'}</strong>{' '}
                      {OPERATOR_LABELS[field.condition.operator]} &ldquo;{field.condition.value}&rdquo;
                    </span>
                  )}
                </div>

                <div className={styles.fieldActions}>
                  <Button
                    size="sm"
                    variant="ghost"
                    disabled={index === 0}
                    onClick={() => onMoveField(field.id, 'up')}
                    aria-label={`Move ${field.label} up`}
                  >
                    ↑
                  </Button>
                  <Button
                    size="sm"
                    variant="ghost"
                    disabled={index === schema.length - 1}
                    onClick={() => onMoveField(field.id, 'down')}
                    aria-label={`Move ${field.label} down`}
                  >
                    ↓
                  </Button>
                  <Button
                    size="sm"
                    variant="secondary"
                    onClick={() => handleOpenEdit(field)}
                  >
                    Edit
                  </Button>
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => setDeleteTarget(field)}
                    aria-label={`Delete ${field.label}`}
                  >
                    Delete
                  </Button>
                </div>
              </div>
            ))}
          </div>
        )}
      </Card>

      <Card>
        <div className={styles.panelHeader}>
          <div>
            <h2 className={styles.panelTitle}>Live Form Preview</h2>
            <p className={styles.panelSubtitle}>
              Test conditional visibility rules in real time.
            </p>
          </div>
        </div>

        <div className={styles.previewBanner}>
          Try changing values below (e.g., Category) to preview conditional fields.
        </div>

        <div className={styles.previewForm}>
          {schema.map((field) => {
            if (!visibilityMap[field.id]) return null;
            const val = previewValues[field.id] ?? '';

            if (field.type === 'dropdown') {
              return (
                <Select
                  key={field.id}
                  label={field.label}
                  required={field.required}
                  value={String(val)}
                  onChange={(e) =>
                    setPreviewValues((prev) => ({ ...prev, [field.id]: e.target.value }))
                  }
                >
                  <option value="">Select {field.label}...</option>
                  {(field.options ?? []).map((opt) => (
                    <option key={opt} value={opt}>
                      {opt}
                    </option>
                  ))}
                </Select>
              );
            }

            return (
              <Input
                key={field.id}
                label={field.label}
                type={field.type === 'number' ? 'number' : field.type === 'date' ? 'date' : 'text'}
                required={field.required}
                value={String(val)}
                placeholder={`Enter ${field.label.toLowerCase()}...`}
                onChange={(e) =>
                  setPreviewValues((prev) => ({ ...prev, [field.id]: e.target.value }))
                }
              />
            );
          })}
          {schema.length === 0 && (
            <p style={{ color: 'var(--text-muted)', margin: 0 }}>
              Add custom fields on the left to preview them here.
            </p>
          )}
        </div>
      </Card>

      {editorOpen && (
        <FieldEditorModal
          key={editingField?.id ?? 'new'}
          open={editorOpen}
          editingField={editingField}
          schema={schema}
          onClose={() => setEditorOpen(false)}
          onSave={handleSave}
        />
      )}

      <Modal
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        title={`Delete "${deleteTarget?.label}"?`}
        footer={
          <>
            <Button variant="secondary" onClick={() => setDeleteTarget(null)}>
              Cancel
            </Button>
            <Button
              variant="danger"
              onClick={() => {
                if (deleteTarget) onDeleteField(deleteTarget.id);
                setDeleteTarget(null);
              }}
            >
              Delete Field
            </Button>
          </>
        }
      >
        <p style={{ marginTop: 0 }}>
          This will remove <strong>{deleteTarget?.label}</strong> from the Expense Form and hide its
          column from the Expense Table.
        </p>
        {deleteImpact.dependentLabels.length > 0 && (
          <p style={{ color: 'var(--status-warning)', fontSize: 'var(--text-xs)' }}>
            Conditional rules on <strong>{deleteImpact.dependentLabels.join(', ')}</strong> depend on
            this field and will be cleared.
          </p>
        )}
        {deleteImpact.hasData && (
          <p style={{ color: 'var(--text-secondary)', fontSize: 'var(--text-xs)' }}>
            Existing expenses have saved values for this field; historical records will remain
            intact.
          </p>
        )}
      </Modal>
    </div>
  );
}
