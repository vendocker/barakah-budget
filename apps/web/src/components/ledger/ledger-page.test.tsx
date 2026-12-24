// @vitest-environment jsdom
import { I18nProvider } from '@barakah/ui/i18n/client';
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { serverGet } from '../../lib/server-api';
import { LedgerPage } from './ledger-page';

vi.mock('next/navigation', () => ({
  useRouter: () => ({ refresh: vi.fn() }),
  notFound: () => {
    throw new Error('not found');
  },
  redirect: vi.fn(),
}));
vi.mock('../../lib/server-api', () => ({ serverGet: vi.fn() }));
vi.mock('../../lib/ledger-data', () => ({
  getMe: async () => ({ timezone: 'Asia/Dhaka' }),
  getLedgers: async () => [{ id: 'p', kind: 'personal', household: null, canWrite: true }],
  getSelectedHousehold: async () => null,
}));

const status = {
  income: 100,
  plannedLeft: 0,
  spent: 0,
  availableNow: 0,
  saved: 0,
  savingGoal: 0,
};
const asked = () => vi.mocked(serverGet).mock.calls.map(([path]) => path);
const load = vi.fn(async (_ledgerId: string, _month: string) => {});
async function open(kind: string, m?: string | string[]) {
  const page = await LedgerPage({
    params: Promise.resolve({ kind }),
    searchParams: Promise.resolve(m === undefined ? {} : { m }),
    load,
    children: ({ view, ledger }) => `${ledger.id} ${view.month}`,
  });
  render(<I18nProvider locale="en">{page}</I18nProvider>);
}

beforeEach(() => {
  vi.useFakeTimers({ now: new Date('2026-12-10T06:00:00Z') });
  vi.mocked(serverGet).mockImplementation(
    async (path: string) =>
      ({ month: path.slice(-10), status, earliestMonth: '2026-10-01' }) as never,
  );
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.resetAllMocks();
});

it('shows the status of this month above the tab', async () => {
  await open('personal');
  expect(screen.getByRole('region', { name: "This month's status" })).toBeTruthy();
  expect(screen.getByText('p 2026-12-01')).toBeTruthy();
  expect(asked()).toContain('/ledgers/p/months/2026-12-01');
});

it('shows an earlier month back to the first one of the ledger', async () => {
  await open('personal', '2026-10-01');
  expect(screen.getByText('p 2026-10-01')).toBeTruthy();
});

it('never opens a month out of range: that would create it', async () => {
  for (const m of ['2026-09-01', '2027-02-01', 'junk', ['2026-10-01', '2026-11-01']]) {
    await open('personal', m);
    expect(screen.getByText('p 2026-12-01')).toBeTruthy();
    cleanup();
  }
  expect(new Set(asked())).toEqual(new Set(['/ledgers/p/months/2026-12-01']));
  expect(new Set(load.mock.calls.map(([, month]) => month))).toEqual(new Set(['2026-12-01']));
});

it('loads what the tab needs while the month is still loading', async () => {
  let answer = (_: unknown) => {};
  vi.mocked(serverGet).mockReturnValue(new Promise((resolve) => (answer = resolve)) as never);
  const loadText = vi.fn(async (ledgerId: string, month: string) => `${ledgerId} has ${month}`);
  const page = LedgerPage({
    params: Promise.resolve({ kind: 'personal' }),
    searchParams: Promise.resolve({}),
    load: loadText,
    children: ({ data }) => data,
  });
  await vi.waitFor(() => expect(loadText).toHaveBeenCalledWith('p', '2026-12-01'));
  answer({ month: '2026-12-01', status, earliestMonth: null });
  render(<I18nProvider locale="en">{await page}</I18nProvider>);
  expect(screen.getByText('p has 2026-12-01')).toBeTruthy();
});

it('knows only the two kinds of ledger', async () => {
  await expect(open('shop')).rejects.toThrow('not found');
});
