import { expect, test } from 'vitest';
import { LedgerSummarySchema } from './ledger.js';

const id = '6a1f2b9e-1c2d-4e5f-8a9b-0c1d2e3f4a5b';

test('a personal ledger has no household', () => {
  const personal = { id, kind: 'personal', household: null, canWrite: true };
  expect(LedgerSummarySchema.parse(personal)).toEqual(personal);
});

test('a household ledger carries its household and the role of the caller', () => {
  const household = { id, name: 'Home', ownerId: id, role: 'viewer' };
  const summary = { id, kind: 'household', household, canWrite: false };
  expect(LedgerSummarySchema.parse(summary)).toEqual(summary);
  expect(
    LedgerSummarySchema.safeParse({ ...summary, household: { ...household, role: 'OWNER' } })
      .success,
  ).toBe(false);
});
