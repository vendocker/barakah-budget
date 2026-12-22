import { expect, test } from 'vitest';
import { balancesByAccount } from './balances.js';

test('balance = opening + income - expense, per account', () => {
  const sums = [
    { accountId: 'a', kind: 'INCOME' as const, _sum: { amountMinor: 10_000n } },
    { accountId: 'a', kind: 'EXPENSE' as const, _sum: { amountMinor: 2_550n } },
    { accountId: 'b', kind: 'EXPENSE' as const, _sum: { amountMinor: 100n } },
  ];
  const b = balancesByAccount(sums);
  expect(b('a', 500n)).toBe(7_950n);
  expect(b('b', 0n)).toBe(-100n);
  expect(b('untouched', -300n)).toBe(-300n);
});

test('null sums count as zero', () => {
  const b = balancesByAccount([{ accountId: 'a', kind: 'INCOME', _sum: { amountMinor: null } }]);
  expect(b('a', 1n)).toBe(1n);
});
