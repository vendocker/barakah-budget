import type { LedgerSummary } from '@barakah/shared';
import { describe, expect, it } from 'vitest';
import { homeTarget, pickHousehold } from './ledgers';

const personal: LedgerSummary = { id: 'p', kind: 'personal', household: null, canWrite: true };
const hh = (id: string, role: 'partner' | 'viewer'): LedgerSummary => ({
  id: `ledger-${id}`,
  kind: 'household',
  household: { id, name: id, ownerId: 'o', role },
  canWrite: role === 'partner',
});
const a = hh('a', 'partner');
const b = hh('b', 'viewer');

describe('pickHousehold', () => {
  it('picks the selected household', () => expect(pickHousehold([personal, a, b], 'b')).toBe(b));
  it('falls back to the first household when the cookie is stale', () =>
    expect(pickHousehold([personal, a, b], 'gone')).toBe(a));
  it('picks the first household when none was chosen', () =>
    expect(pickHousehold([personal, a, b], null)).toBe(a));
  it('has no household ledger without a membership', () =>
    expect(pickHousehold([personal], 'a')).toBeNull());
});

describe('homeTarget', () => {
  it('sends members home to the household', () =>
    expect(homeTarget([personal, a], null)).toBe('/ledger/household'));
  it('sends everyone else to the personal ledger', () =>
    expect(homeTarget([personal], null)).toBe('/ledger/personal'));
});
