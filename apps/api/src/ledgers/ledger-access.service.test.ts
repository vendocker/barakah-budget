import { describe, expect, it, vi } from 'vitest';
import { LedgerAccessService } from './ledger-access.service.js';

const me = 'aaaaaaaa-1c2d-4e5f-8a9b-0c1d2e3f4a5b';
const other = 'bbbbbbbb-1c2d-4e5f-8a9b-0c1d2e3f4a5b';
const id = '6a1f2b9e-1c2d-4e5f-8a9b-0c1d2e3f4a5b';
const householdId = 'cccccccc-1c2d-4e5f-8a9b-0c1d2e3f4a5b';

const personalOf = (ownerId: string) => ({
  id,
  kind: 'PERSONAL',
  ownerId,
  householdId: null,
  household: null,
});
const householdWith = (userId: string, role: 'PARTNER' | 'VIEWER') => ({
  id,
  kind: 'HOUSEHOLD',
  ownerId: null,
  householdId,
  household: { members: [{ userId, role }] },
});
const service = (ledger: unknown) =>
  new LedgerAccessService({
    ledger: { findUnique: vi.fn().mockResolvedValue(ledger) },
  } as never);

describe('LedgerAccessService.resolve', () => {
  it.each([
    [
      'personal owner',
      personalOf(me),
      me,
      { id, kind: 'personal', householdId: null, canWrite: true },
    ],
    ['someone else on a personal ledger', personalOf(other), me, null],
    [
      'household partner',
      householdWith(me, 'PARTNER'),
      me,
      { id, kind: 'household', householdId, canWrite: true },
    ],
    [
      'household viewer',
      householdWith(me, 'VIEWER'),
      me,
      { id, kind: 'household', householdId, canWrite: false },
    ],
    ['not a member', householdWith(other, 'PARTNER'), me, null],
  ])('%s', async (_name, ledger, user, expected) => {
    expect(await service(ledger).resolve(user, ledger.id)).toEqual(expected);
  });

  it('knows nothing about a ledger that does not exist', async () => {
    expect(await service(null).resolve(me, id)).toBeNull();
  });
});
