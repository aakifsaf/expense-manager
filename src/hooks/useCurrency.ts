import { useCallback, useState } from 'react';
import type { CurrencyCode } from '../domain/types';
import { loadCurrency, saveCurrency } from '../storage/localStorageAdapter';

export function useCurrency() {
  const [currency, setCurrencyState] = useState<CurrencyCode>(() => loadCurrency());

  const setCurrency = useCallback((code: CurrencyCode) => {
    setCurrencyState(code);
    saveCurrency(code);
  }, []);

  return { currency, setCurrency };
}
