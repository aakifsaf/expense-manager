import { useCallback, useState } from 'react';
import type { Member } from '../domain/types';
import { loadMembers, saveMembers } from '../storage/localStorageAdapter';

export function useMembers() {
  const [members, setMembers] = useState<Member[]>(() => loadMembers());

  const persist = useCallback((next: Member[]) => {
    setMembers(next);
    saveMembers(next);
  }, []);

  const addMember = useCallback(
    (name: string): boolean => {
      const trimmed = name.trim();
      if (!trimmed) return false;
      if (members.some((m) => m.name.toLowerCase() === trimmed.toLowerCase())) {
        return false;
      }
      const id = `mem_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
      persist([...members, { id, name: trimmed }]);
      return true;
    },
    [members, persist]
  );

  const removeMember = useCallback(
    (id: string) => {
      persist(members.filter((m) => m.id !== id));
    },
    [members, persist]
  );

  return {
    members,
    addMember,
    removeMember,
  };
}
