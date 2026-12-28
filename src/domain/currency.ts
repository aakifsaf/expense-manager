import type { CurrencyCode, CurrencyConfig } from './types';

export const SUPPORTED_CURRENCIES: Record<CurrencyCode, CurrencyConfig> = {
  USD: { code: 'USD', symbol: '$', name: 'US Dollar', decimals: 2, locale: 'en-US' },
  EUR: { code: 'EUR', symbol: '€', name: 'Euro', decimals: 2, locale: 'en-IE' },
  GBP: { code: 'GBP', symbol: '£', name: 'British Pound', decimals: 2, locale: 'en-GB' },
  INR: { code: 'INR', symbol: '₹', name: 'Indian Rupee', decimals: 2, locale: 'en-IN' },
  JPY: { code: 'JPY', symbol: '¥', name: 'Japanese Yen', decimals: 0, locale: 'ja-JP' },
  CAD: { code: 'CAD', symbol: 'CA$', name: 'Canadian Dollar', decimals: 2, locale: 'en-CA' },
  AUD: { code: 'AUD', symbol: 'A$', name: 'Australian Dollar', decimals: 2, locale: 'en-AU' },
};

export const CURRENCY_LIST: CurrencyConfig[] = Object.values(SUPPORTED_CURRENCIES);

const formatterCache = new Map<CurrencyCode, Intl.NumberFormat>();

function getFormatter(code: CurrencyCode): Intl.NumberFormat {
  let fmt = formatterCache.get(code);
  if (!fmt) {
    const cfg = SUPPORTED_CURRENCIES[code];
    fmt = new Intl.NumberFormat(cfg.locale, {
      style: 'currency',
      currency: cfg.code,
      minimumFractionDigits: cfg.decimals,
      maximumFractionDigits: cfg.decimals,
    });
    formatterCache.set(code, fmt);
  }
  return fmt;
}

export function getCurrencyConfig(code: CurrencyCode = 'USD'): CurrencyConfig {
  return SUPPORTED_CURRENCIES[code] ?? SUPPORTED_CURRENCIES.USD;
}

/**
 * Formats integer minor units (e.g., cents for USD/EUR, yen for JPY) into a localized currency string.
 */
export function formatCents(minorUnits: number, currencyCode: CurrencyCode = 'USD'): string {
  const safeUnits = Number.isFinite(minorUnits) ? Math.round(minorUnits) : 0;
  const cfg = getCurrencyConfig(currencyCode);
  const divisor = Math.pow(10, cfg.decimals);
  return getFormatter(cfg.code).format(safeUnits / divisor);
}

/**
 * Parses a decimal amount string or number into integer minor units for the given currency.
 * Returns null if the input is invalid or violates zero/negative constraints.
 */
export function parseDollarsToCents(
  raw: string | number,
  options: { allowZero?: boolean; allowNegative?: boolean; currencyCode?: CurrencyCode } = {}
): number | null {
  const { allowZero = false, allowNegative = false, currencyCode = 'USD' } = options;
  const cleaned =
    typeof raw === 'number' ? String(raw) : raw.trim().replace(/[$€£₹¥,\sA-Z]/gi, '');
  if (!cleaned) return null;

  const num = Number(cleaned);
  if (!Number.isFinite(num)) return null;

  const cfg = getCurrencyConfig(currencyCode);
  const multiplier = Math.pow(10, cfg.decimals);
  const minorUnits = Math.round(num * multiplier);

  if (!allowNegative && minorUnits < 0) return null;
  if (!allowZero && minorUnits === 0) return null;

  return minorUnits;
}

/**
 * Converts integer minor units to a plain input string (e.g., 1250 -> "12.50" for USD, "1250" for JPY).
 */
export function centsToInputString(
  minorUnits: number,
  currencyCode: CurrencyCode = 'USD'
): string {
  const cfg = getCurrencyConfig(currencyCode);
  const divisor = Math.pow(10, cfg.decimals);
  return (minorUnits / divisor).toFixed(cfg.decimals);
}
