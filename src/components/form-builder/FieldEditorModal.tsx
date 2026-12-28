import { useMemo, useState, type FormEvent } from 'react';
import { OPERATOR_LABELS, wouldCreateCycle } from '../../domain/conditionalEngine';
import type { ConditionOperator, CustomFieldSchema, FieldType } from '../../domain/types';
import { Button } from '../ui/Button';
import { Checkbox } from '../ui/Checkbox';
import { Input } from '../ui/Input';
import { Modal } from '../ui/Modal';
import { Select } from '../ui/Select';
import styles from './FormBuilderView.module.css';

interface FieldEditorModalProps {
  open: boolean;
  editingField: CustomFieldSchema | null;
  schema: CustomFieldSchema[];
  onClose: () => void;
  onSave: (data: Omit<CustomFieldSchema, 'id' | 'order'>) => void;
}

export function FieldEditorModal({
  open,
  editingField,
  schema,
  onClose,
  onSave,
}: FieldEditorModalProps) {
  const availableSources = useMemo(() => {
    return schema.filter((f) => {
      if (editingField && f.id === editingField.id) return false;
      if (editingField && wouldCreateCycle(schema, editingField.id, f.id)) return false;
      return true;
    });
  }, [schema, editingField]);

  const [label, setLabel] = useState(() => editingField?.label ?? '');
  const [type, setType] = useState<FieldType>(() => editingField?.type ?? 'text');
  const [required, setRequired] = useState(() => editingField?.required ?? false);
  const [optionsText, setOptionsText] = useState(() =>
    editingField ? (editingField.options ?? []).join(', ') : 'Option 1, Option 2'
  );
  const [hasCondition, setHasCondition] = useState(() => Boolean(editingField?.condition));
  const [sourceFieldId, setSourceFieldId] = useState(
    () => editingField?.condition?.sourceFieldId ?? availableSources[0]?.id ?? ''
  );
  const [operator, setOperator] = useState<ConditionOperator>(
    () => editingField?.condition?.operator ?? 'equals'
  );
  const [value, setValue] = useState(() => editingField?.condition?.value ?? '');
  const [error, setError] = useState('');

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const trimmedLabel = label.trim();
    if (!trimmedLabel) {
      setError('Field label is required.');
      return;
    }

    let parsedOptions: string[] | undefined;
    if (type === 'dropdown') {
      parsedOptions = optionsText
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);
      if (parsedOptions.length === 0) {
        setError('Dropdown fields require at least one comma-separated option.');
        return;
      }
    }

    if (hasCondition) {
      if (!sourceFieldId) {
        setError('Select a source field for the conditional rule.');
        return;
      }
      if (!value.trim()) {
        setError('Enter a comparison value for the conditional rule.');
        return;
      }
    }

    onSave({
      label: trimmedLabel,
      type,
      required,
      options: parsedOptions,
      condition: hasCondition
        ? { sourceFieldId, operator, value: value.trim() }
        : null,
    });
    onClose();
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={editingField ? `Edit "${editingField.label}"` : 'Add Custom Field'}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" form="field-editor-form">
            {editingField ? 'Save Changes' : 'Add Field'}
          </Button>
        </>
      }
    >
      <form id="field-editor-form" className={styles.modalForm} onSubmit={handleSubmit}>
        <Input
          label="Field Label"
          required
          placeholder="e.g., Hotel Name, Receipt ID"
          value={label}
          onChange={(e) => {
            setLabel(e.target.value);
            setError('');
          }}
        />

        <Select
          label="Field Type"
          value={type}
          onChange={(e) => setType(e.target.value as FieldType)}
        >
          <option value="text">Text</option>
          <option value="number">Number</option>
          <option value="date">Date</option>
          <option value="dropdown">Dropdown</option>
        </Select>

        {type === 'dropdown' && (
          <Input
            label="Dropdown Options (comma-separated)"
            required
            placeholder="Travel, Food, Utilities"
            value={optionsText}
            onChange={(e) => setOptionsText(e.target.value)}
            hint="Separate options with commas."
          />
        )}

        <Checkbox
          label="Required when visible"
          checked={required}
          onChange={(e) => setRequired(e.target.checked)}
        />

        {availableSources.length > 0 && (
          <div className={styles.conditionBox}>
            <Checkbox
              label="Only show this field when a condition is met"
              checked={hasCondition}
              onChange={(e) => setHasCondition(e.target.checked)}
            />

            {hasCondition && (
              <>
                <div className={styles.conditionGrid}>
                  <Select
                    label="When Field"
                    value={sourceFieldId}
                    onChange={(e) => setSourceFieldId(e.target.value)}
                  >
                    {availableSources.map((src) => (
                      <option key={src.id} value={src.id}>
                        {src.label}
                      </option>
                    ))}
                  </Select>

                  <Select
                    label="Operator"
                    value={operator}
                    onChange={(e) => setOperator(e.target.value as ConditionOperator)}
                  >
                    {(Object.keys(OPERATOR_LABELS) as ConditionOperator[]).map((op) => (
                      <option key={op} value={op}>
                        {OPERATOR_LABELS[op]}
                      </option>
                    ))}
                  </Select>
                </div>

                <Input
                  label="Value"
                  placeholder="e.g., Travel"
                  value={value}
                  onChange={(e) => setValue(e.target.value)}
                />
              </>
            )}
          </div>
        )}

        {error && (
          <div role="alert" style={{ color: 'var(--status-negative)', fontSize: 'var(--text-xs)' }}>
            {error}
          </div>
        )}
      </form>
    </Modal>
  );
}
