import { describe, expect, it } from 'vitest';
import { parseAmount, parseDate } from '@/lib/import/parser';

describe('parseDate', () => {
  it('parses DD/MM/YYYY and D/M/YYYY formats', () => {
    expect(parseDate('05/12/2026')).toBe('2026-12-05');
    expect(parseDate('5/1/2026')).toBe('2026-01-05');
    expect(parseDate('29/02/2024')).toBe('2024-02-29');
  });

  it('parses DD-MM-YYYY and D-M-YYYY formats', () => {
    expect(parseDate('15-08-2026')).toBe('2026-08-15');
    expect(parseDate('2-11-2026')).toBe('2026-11-02');
  });

  it('parses DD MMM YYYY formats', () => {
    expect(parseDate('03 Nov 2026')).toBe('2026-11-03');
    expect(parseDate('5-Dec-2026')).toBe('2026-12-05');
    expect(parseDate('15 January, 2026')).toBe('2026-01-15');
  });

  it('parses YYYY-MM-DD formats and strips trailing timestamps', () => {
    expect(parseDate('2026-11-05')).toBe('2026-11-05');
    expect(parseDate('2026-12-05T14:30:00Z')).toBe('2026-12-05');
    expect(parseDate('05/12/2026 09:15:00')).toBe('2026-12-05');
  });

  it('rejects invalid calendar dates and non-date strings', () => {
    expect(parseDate('30/02/2026')).toBeNull();
    expect(parseDate('32-01-2026')).toBeNull();
    expect(parseDate('15/13/2026')).toBeNull();
    expect(parseDate('Opening Balance')).toBeNull();
    expect(parseDate('')).toBeNull();
    expect(parseDate(null)).toBeNull();
  });
});

describe('parseAmount', () => {
  it('parses numbers and comma-formatted amounts', () => {
    expect(parseAmount(1250.5)).toEqual({
      amount: 1250.5,
      indicator: null,
      isNegative: false,
    });
    expect(parseAmount('1,23,456.78')).toEqual({
      amount: 123456.78,
      indicator: null,
      isNegative: false,
    });
  });

  it('strips currency symbols such as ₹, Rs., and INR', () => {
    expect(parseAmount('₹485.50')).toEqual({
      amount: 485.5,
      indicator: null,
      isNegative: false,
    });
    expect(parseAmount('₹1,23,456.78')).toEqual({
      amount: 123456.78,
      indicator: null,
      isNegative: false,
    });
    expect(parseAmount('Rs. 22,500.00')).toEqual({
      amount: 22500,
      indicator: null,
      isNegative: false,
    });
    expect(parseAmount('INR 1,234.50')).toEqual({
      amount: 1234.5,
      indicator: null,
      isNegative: false,
    });
  });

  it('handles negative signs and accounting parentheses', () => {
    expect(parseAmount('-1,500.25')).toEqual({
      amount: 1500.25,
      indicator: null,
      isNegative: true,
    });
    expect(parseAmount('(2,000.00)')).toEqual({
      amount: 2000,
      indicator: null,
      isNegative: true,
    });
  });

  it('extracts trailing and leading Dr/Cr indicators', () => {
    expect(parseAmount('1,250.00 Dr')).toEqual({
      amount: 1250,
      indicator: 'dr',
      isNegative: false,
    });
    expect(parseAmount('₹45,000.00 Cr')).toEqual({
      amount: 45000,
      indicator: 'cr',
      isNegative: false,
    });
    expect(parseAmount('500.00DR')).toEqual({
      amount: 500,
      indicator: 'dr',
      isNegative: false,
    });
  });

  it('returns null for empty, placeholder, or invalid amounts', () => {
    expect(parseAmount('')).toBeNull();
    expect(parseAmount('-')).toBeNull();
    expect(parseAmount('N/A')).toBeNull();
    expect(parseAmount('abc')).toBeNull();
    expect(parseAmount(null)).toBeNull();
  });
});
