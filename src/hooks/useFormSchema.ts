import { useCallback, useState } from 'react';
import type { CustomFieldSchema } from '../domain/types';
import { loadFormSchema, saveFormSchema } from '../storage/localStorageAdapter';

export function useFormSchema() {
  const [schema, setSchema] = useState<CustomFieldSchema[]>(() => loadFormSchema());

  const persist = useCallback((next: CustomFieldSchema[]) => {
    const normalized = next.map((f, idx) => ({ ...f, order: idx }));
    setSchema(normalized);
    saveFormSchema(normalized);
  }, []);

  const addField = useCallback(
    (field: Omit<CustomFieldSchema, 'id' | 'order'>) => {
      const id = `fld_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
      const next: CustomFieldSchema[] = [
        ...schema,
        {
          ...field,
          id,
          order: schema.length,
        },
      ];
      persist(next);
    },
    [schema, persist]
  );

  const updateField = useCallback(
    (id: string, patch: Omit<CustomFieldSchema, 'id' | 'order'>) => {
      const next = schema.map((f) => (f.id === id ? { ...f, ...patch } : f));
      persist(next);
    },
    [schema, persist]
  );

  const moveField = useCallback(
    (id: string, direction: 'up' | 'down') => {
      const index = schema.findIndex((f) => f.id === id);
      if (index === -1) return;
      const targetIndex = direction === 'up' ? index - 1 : index + 1;
      if (targetIndex < 0 || targetIndex >= schema.length) return;

      const copy = [...schema];
      const [moved] = copy.splice(index, 1);
      if (!moved) return;
      copy.splice(targetIndex, 0, moved);
      persist(copy);
    },
    [schema, persist]
  );

  const deleteField = useCallback(
    (id: string) => {
      const next = schema
        .filter((f) => f.id !== id)
        .map((f) =>
          f.condition?.sourceFieldId === id ? { ...f, condition: null } : f
        );
      persist(next);
    },
    [schema, persist]
  );

  return {
    schema,
    addField,
    updateField,
    moveField,
    deleteField,
  };
}
