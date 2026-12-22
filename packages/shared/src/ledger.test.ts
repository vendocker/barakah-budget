import { describe, expect, test } from 'vitest';
import {
  CreateAccountRequestSchema,
  CreateCategoryRequestSchema,
  CreateTransactionRequestSchema,
  TransactionListQuerySchema,
  UpdateAccountRequestSchema,
  UpdateTransactionRequestSchema,
} from './ledger.js';

const uuid = '6a1f2b9e-1c2d-4e5f-8a9b-0c1d2e3f4a5b';

describe('money is integer minor units', () => {
  test('opening balance defaults to 0 and may be negative', () => {
    expect(CreateAccountRequestSchema.parse({ name: ' Wallet ', type: 'CASH' })).toEqual({
      name: 'Wallet',
      type: 'CASH',
      openingBalanceMinor: 0,
    });
    expect(
      CreateAccountRequestSchema.parse({ name: 'Card', type: 'CARD', openingBalanceMinor: -5000 })
        .openingBalanceMinor,
    ).toBe(-5000);
  });

  test.each([
    ['fraction', 10.5],
    ['zero', 0],
    ['negative', -1],
    ['beyond safe integer', Number.MAX_SAFE_INTEGER + 1],
    ['string', '100'],
  ])('transaction amount rejects %s', (_l, amountMinor) => {
    const input = { accountId: uuid, kind: 'EXPENSE', amountMinor, occurredOn: '2026-12-19' };
    expect(CreateTransactionRequestSchema.safeParse(input).success).toBe(false);
  });

  test('accepts the largest safe amount', () => {
    const input = {
      accountId: uuid,
      kind: 'INCOME',
      amountMinor: Number.MAX_SAFE_INTEGER,
      occurredOn: '2026-12-19',
    };
    expect(CreateTransactionRequestSchema.parse(input).amountMinor).toBe(Number.MAX_SAFE_INTEGER);
  });
});

describe('transactions', () => {
  const base = { accountId: uuid, kind: 'EXPENSE', amountMinor: 12_550, occurredOn: '2026-02-28' };

  test('category is optional and a blank note becomes null', () => {
    expect(CreateTransactionRequestSchema.parse({ ...base, note: '   ' })).toEqual({
      ...base,
      categoryId: null,
      note: null,
    });
  });

  test.each(['2026-02-30', '19-12-2026', '2026-12-19T10:00:00Z', ''])(
    'rejects date %j',
    (occurredOn) => {
      expect(CreateTransactionRequestSchema.safeParse({ ...base, occurredOn }).success).toBe(false);
    },
  );

  test('update needs at least one field', () => {
    expect(UpdateTransactionRequestSchema.safeParse({}).success).toBe(false);
    expect(UpdateTransactionRequestSchema.parse({ note: 'x' })).toEqual({ note: 'x' });
  });
});

describe('list query', () => {
  test('limit is coerced from the query string, defaults to 50, capped at 100', () => {
    expect(TransactionListQuerySchema.parse({}).limit).toBe(50);
    expect(TransactionListQuerySchema.parse({ limit: '20' }).limit).toBe(20);
    expect(TransactionListQuerySchema.safeParse({ limit: '101' }).success).toBe(false);
    expect(TransactionListQuerySchema.safeParse({ limit: '0' }).success).toBe(false);
  });

  test('from must not be after to', () => {
    expect(
      TransactionListQuerySchema.safeParse({ from: '2026-12-02', to: '2026-12-01' }).success,
    ).toBe(false);
    expect(
      TransactionListQuerySchema.safeParse({ from: '2026-12-01', to: '2026-12-01' }).success,
    ).toBe(true);
  });
});

test('names are trimmed and must not be blank', () => {
  expect(CreateCategoryRequestSchema.safeParse({ name: '  ', kind: 'EXPENSE' }).success).toBe(
    false,
  );
  expect(
    CreateCategoryRequestSchema.safeParse({ name: 'x'.repeat(61), kind: 'INCOME' }).success,
  ).toBe(false);
  expect(UpdateAccountRequestSchema.safeParse({}).success).toBe(false);
  expect(UpdateAccountRequestSchema.parse({ archived: true })).toEqual({ archived: true });
});

test('ledger validation messages are written for people', () => {
  const r = CreateTransactionRequestSchema.safeParse({
    accountId: uuid,
    kind: 'EXPENSE',
    amountMinor: 0,
    occurredOn: '2026-13-01',
  });
  const fields = r.error?.flatten().fieldErrors;
  expect(fields?.amountMinor).toEqual(['Enter an amount greater than 0']);
  expect(fields?.occurredOn).toEqual(['Enter a valid date']);
  const name = CreateAccountRequestSchema.safeParse({ name: ' ', type: 'CASH' });
  expect(name.error?.flatten().fieldErrors.name).toEqual(['Enter a name']);
});
