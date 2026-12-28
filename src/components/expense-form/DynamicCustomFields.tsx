import type { CustomFieldSchema } from '../../domain/types';
import { Input } from '../ui/Input';
import { Select } from '../ui/Select';
import styles from './ExpenseFormPanel.module.css';

interface DynamicCustomFieldsProps {
  schema: CustomFieldSchema[];
  visibilityMap: Record<string, boolean>;
  customValues: Record<string, string | number>;
  errors: Record<string, string>;
  onChangeValue: (fieldId: string, value: string) => void;
}

export function DynamicCustomFields({
  schema,
  visibilityMap,
  customValues,
  errors,
  onChangeValue,
}: DynamicCustomFieldsProps) {
  if (schema.length === 0) return null;

  return (
    <div className={styles.section}>
      <h3 className={styles.sectionTitle}>Details</h3>
      {schema.map((field) => {
        if (!visibilityMap[field.id]) return null;
        const val = customValues[field.id] ?? '';
        const err = errors[`custom_${field.id}`];

        if (field.type === 'dropdown') {
          return (
            <div key={field.id} className={styles.conditionalReveal}>
              <Select
                label={field.label}
                required={field.required}
                value={String(val)}
                error={err}
                onChange={(e) => onChangeValue(field.id, e.target.value)}
              >
                <option value="">Select {field.label}...</option>
                {(field.options ?? []).map((opt) => (
                  <option key={opt} value={opt}>
                    {opt}
                  </option>
                ))}
              </Select>
            </div>
          );
        }

        return (
          <div key={field.id} className={styles.conditionalReveal}>
            <Input
              label={field.label}
              type={
                field.type === 'number'
                  ? 'number'
                  : field.type === 'date'
                    ? 'date'
                    : 'text'
              }
              required={field.required}
              value={String(val)}
              error={err}
              onChange={(e) => onChangeValue(field.id, e.target.value)}
            />
          </div>
        );
      })}
    </div>
  );
}
