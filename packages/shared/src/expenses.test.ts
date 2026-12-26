import { describe, expect, it } from 'vitest';
import {
  entryBounds,
  CreateExpenseRequestSchema,
  CreateTransferRequestSchema,
  ExpenseSchema,
  PaymentMethodSchema,
  TransferSideSchema,
} from './expenses.js';

const id = '00000000-0000-4000-8000-000000000003';
const expense = {
  id,
  spentOn: '2026-12-22',
  name: ' Rice ',
  amountMinor: 65000,
  paymentMethod: 'bkash',
  planItemId: null,
  tier: 'need',
};

describe('expense contracts', () => {
  it('trims names and accepts whole paisa up to the database limit', () => {
    expect(CreateExpenseRequestSchema.parse(expense)).toMatchObject({
      name: 'Rice',
      amountMinor: 65000,
    });
    expect(
      CreateExpenseRequestSchema.safeParse({ ...expense, amountMinor: 999_999_999_999 }).success,
    ).toBe(true);
  });

  it('rejects invalid dates, names, payment methods, tiers and amounts', () => {
    for (const invalid of [
      { spentOn: '2026-12-32' },
      { name: ' ' },
      { name: 'x\u0000y' },
      { id: undefined },
      { spentOn: '2026-02-31' },
      { name: 'x'.repeat(61) },
      { paymentMethod: 'cheque' },
      { tier: 'misc' },
      { amountMinor: 0 },
      { amountMinor: 1.2 },
      { amountMinor: 1_000_000_000_000 },
      { planItemId: 'bad' },
    ])
      expect(CreateExpenseRequestSchema.safeParse({ ...expense, ...invalid }).success).toBe(false);
  });

  it('keeps all five payment methods and validates output contracts', () => {
    expect(PaymentMethodSchema.options).toEqual(['cash', 'bkash', 'nagad', 'bank', 'card']);
    expect(
      ExpenseSchema.safeParse({
        ...expense,
        name: 'Rice',
        itemKey: 'rice',
        createdBy: null,
        createdAt: '2026-12-22T00:00:00.000Z',
      }).success,
    ).toBe(true);
    expect(
      TransferSideSchema.safeParse({
        id: '00000000-0000-4000-8000-000000000001',
        direction: 'in',
        counterpartName: null,
        amountMinor: 1,
        transferredOn: '2026-12-22',
      }).success,
    ).toBe(true);
  });

  it('validates transfer input and date-only values', () => {
    const input = {
      id,
      fromLedgerId: '00000000-0000-4000-8000-000000000001',
      toLedgerId: '00000000-0000-4000-8000-000000000002',
      amountMinor: 100,
      transferredOn: '2026-12-22',
    };
    expect(CreateTransferRequestSchema.safeParse(input).success).toBe(true);
    expect(CreateTransferRequestSchema.safeParse({ ...input, amountMinor: -1 }).success).toBe(
      false,
    );
    expect(
      CreateTransferRequestSchema.safeParse({ ...input, transferredOn: '2026-13-22' }).success,
    ).toBe(false);
  });
});

it('uses the later first month and includes the last day of next month', () => {
  expect(entryBounds('2028-01-01', '2027-11-01', '2027-12-01')).toEqual({
    min: '2027-12-01',
    max: '2028-02-29',
  });
  expect(entryBounds('2026-12-01', '2026-11-01', null)).toEqual({
    min: '2026-12-01',
    max: '2027-01-31',
  });
});
