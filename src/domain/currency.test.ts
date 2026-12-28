import { describe, expect, it } from 'vitest';
import { centsToInputString, formatCents, parseDollarsToCents } from './currency';

describe('currency', () => {
  it('formats positive, zero, and negative cents', () => {
    expect(formatCents(1234)).toBe('$12.34');
    expect(formatCents(0)).toBe('$0.00');
    expect(formatCents(-505)).toBe('-$5.05');
  });

  it('parses dollar strings to integer cents without float drift', () => {
    expect(parseDollarsToCents('19.99')).toBe(1999);
    expect(parseDollarsToCents('$1,234.56')).toBe(123456);
    expect(parseDollarsToCents('0.1')).toBe(10);
    expect(parseDollarsToCents('0')).toBeNull();
    expect(parseDollarsToCents('0', { allowZero: true })).toBe(0);
    expect(parseDollarsToCents('-5')).toBeNull();
    expect(parseDollarsToCents('abc')).toBeNull();
  });

  it('converts cents to input string', () => {
    expect(centsToInputString(1050)).toBe('10.50');
    expect(centsToInputString(5)).toBe('0.05');
    expect(centsToInputString(1500, 'JPY')).toBe('1500');
  });

  it('formats and parses EUR, INR, and zero-decimal JPY', () => {
    expect(formatCents(1250, 'EUR')).toContain('12.50');
    expect(formatCents(1250, 'EUR')).toContain('€');
    expect(formatCents(1250, 'INR')).toContain('₹');
    expect(formatCents(1500, 'JPY')).toBe('￥1,500');
    expect(parseDollarsToCents('1500', { currencyCode: 'JPY' })).toBe(1500);
  });
});
