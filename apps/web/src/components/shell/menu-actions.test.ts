import type { LedgerSummary } from '@barakah/shared';
import { beforeEach, describe, expect, test, vi } from 'vitest';
import { browserApi } from '../../lib/browser-api';
import { selectHousehold } from '../../lib/select-household';
import { ledgerTarget, saveLocale, signOut } from './menu-actions';

vi.mock('../../lib/browser-api', () => ({ browserApi: vi.fn() }));
vi.mock('../../lib/select-household', () => ({ selectHousehold: vi.fn() }));

const personal: LedgerSummary = { id: 'p', kind: 'personal', household: null, canWrite: true };
const household: LedgerSummary = {
  id: 'l1',
  kind: 'household',
  household: { id: 'h1', name: 'Home', ownerId: 'o', role: 'viewer' },
  canWrite: false,
};

beforeEach(() => vi.resetAllMocks());

describe('ledgerTarget', () => {
  test('remembers the household before opening it, keeping the month', async () => {
    expect(await ledgerTarget(household, '?m=2027-01-01')).toBe(
      '/ledger/household/plan?m=2027-01-01',
    );
    expect(selectHousehold).toHaveBeenCalledWith('h1');
  });

  test('the personal ledger leaves the chosen household alone', async () => {
    expect(await ledgerTarget(personal, '')).toBe('/ledger/personal/plan');
    expect(selectHousehold).not.toHaveBeenCalled();
  });

  test('opens nothing when the choice could not be saved', async () => {
    vi.mocked(selectHousehold).mockRejectedValue(new Error('offline'));
    expect(await ledgerTarget(household, '')).toBeNull();
  });
});

describe.each([
  ['saveLocale', () => saveLocale('en'), '/me', { method: 'PATCH', body: { locale: 'en' } }],
  ['signOut', () => signOut(), '/auth/logout', { method: 'POST' }],
])('%s', (_name, run, path, options) => {
  test.each([true, false])('tells whether the API accepted it: %s', async (ok) => {
    vi.mocked(browserApi).mockResolvedValue({ ok } as never);
    expect(await run()).toBe(ok);
    expect(browserApi).toHaveBeenCalledWith(
      path,
      expect.toSatisfy(() => true),
      options,
    );
  });
});
