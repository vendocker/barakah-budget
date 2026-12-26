import type { LedgerSummary } from '@barakah/shared';
import { beforeEach, describe, expect, test, vi } from 'vitest';
import { browserApi } from '../../lib/browser-api';
import { clearPageCaches } from '../../lib/clear-page-caches';
import { unsubscribePush } from '../../lib/push';
import { selectHousehold } from '../../lib/select-household';
import { ledgerTarget, saveLocale, signOut } from './menu-actions';

vi.mock('../../lib/browser-api', () => ({ browserApi: vi.fn() }));
vi.mock('../../lib/clear-page-caches', () => ({ clearPageCaches: vi.fn() }));
vi.mock('../../lib/push', () => ({ unsubscribePush: vi.fn() }));
vi.mock('../../lib/select-household', () => ({ selectHousehold: vi.fn() }));

const personal: LedgerSummary = { id: 'p', kind: 'personal', household: null, canWrite: true };
const household: LedgerSummary = {
  id: 'l1',
  kind: 'household',
  household: { id: 'h1', name: 'Home', ownerId: 'o', role: 'viewer' },
  canWrite: false,
};

beforeEach(() => {
  vi.resetAllMocks();
  vi.mocked(unsubscribePush).mockResolvedValue(undefined);
  vi.mocked(clearPageCaches).mockResolvedValue(true);
});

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

describe('signing out', () => {
  // The next person on a shared phone must not get this person's reminders.
  test('first ends the reminders of this browser, while the session still allows it', async () => {
    const order: string[] = [];
    vi.mocked(unsubscribePush).mockImplementation(async () => void order.push('unsubscribe'));
    vi.mocked(browserApi).mockImplementation(async (path) => {
      order.push(path);
      return { ok: true } as never;
    });
    vi.mocked(clearPageCaches).mockImplementation(async () => {
      order.push('clear-caches');
      return true;
    });
    await signOut();
    expect(order).toEqual(['unsubscribe', '/auth/logout', 'clear-caches']);
  });

  test('does not report successful sign-out when the worker cannot confirm cache deletion', async () => {
    vi.mocked(browserApi).mockResolvedValue({ ok: true } as never);
    vi.mocked(clearPageCaches).mockResolvedValue(false);

    expect(await signOut()).toBe(false);
  });

  test('waits for cache invalidation acknowledgement before reporting successful sign-out', async () => {
    let acknowledge!: (success: boolean) => void;
    vi.mocked(browserApi).mockResolvedValue({ ok: true } as never);
    vi.mocked(clearPageCaches).mockReturnValue(
      new Promise<boolean>((resolve) => (acknowledge = resolve)),
    );
    let completed = false;
    const result = signOut().then((success) => {
      completed = true;
      return success;
    });

    await vi.waitFor(() => expect(clearPageCaches).toHaveBeenCalledOnce());
    expect(completed).toBe(false);
    acknowledge(true);
    await expect(result).resolves.toBe(true);
  });

  test('does not clear caches when the logout API rejects the request', async () => {
    vi.mocked(browserApi).mockResolvedValue({ ok: false } as never);

    expect(await signOut()).toBe(false);
    expect(clearPageCaches).not.toHaveBeenCalled();
  });

  test('goes on when that fails', async () => {
    vi.mocked(unsubscribePush).mockRejectedValue(new Error('no service worker'));
    vi.mocked(browserApi).mockResolvedValue({ ok: true } as never);
    expect(await signOut()).toBe(true);
  });
});
