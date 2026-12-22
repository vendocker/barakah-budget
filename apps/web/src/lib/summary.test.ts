import { describe, expect, test } from 'vitest';
import { monthRange, summarize, toDateString } from './summary';

describe('toDateString', () => {
  test('uses the local calendar date, not UTC', () => {
    expect(toDateString(new Date(2026, 0, 5, 23, 30))).toBe('2026-01-05');
    expect(toDateString(new Date(2026, 11, 31, 0, 5))).toBe('2026-12-31');
  });
});

describe('monthRange', () => {
  test('first day of the month to today', () => {
    expect(monthRange(new Date(2026, 11, 19, 10))).toEqual({
      from: '2026-12-01',
      to: '2026-12-19',
      label: 'December 2026',
    });
  });

  test('handles leap February', () => {
    expect(monthRange(new Date(2028, 1, 29))).toMatchObject({
      from: '2028-02-01',
      to: '2028-02-29',
    });
  });
});

describe('summarize', () => {
  test('income, expense and net in minor units', () => {
    expect(
      summarize([
        { kind: 'INCOME', amountMinor: 100_000 },
        { kind: 'EXPENSE', amountMinor: 25_025 },
        { kind: 'EXPENSE', amountMinor: 75 },
      ]),
    ).toEqual({ incomeMinor: 100_000, expenseMinor: 25_100, netMinor: 74_900, count: 3 });
  });

  test('empty is all zeros', () => {
    expect(summarize([])).toEqual({ incomeMinor: 0, expenseMinor: 0, netMinor: 0, count: 0 });
  });
});
