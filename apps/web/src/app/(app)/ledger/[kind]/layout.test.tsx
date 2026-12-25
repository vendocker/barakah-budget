// @vitest-environment jsdom
import type { LedgerSummary } from '@barakah/shared';
import { I18nProvider } from '@barakah/ui/i18n/client';
import { dictionaries } from '@barakah/ui/i18n/dictionaries';
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { MonthCloseGate } from '../../../../components/savings/month-close-gate';
import LedgerLayout from './layout';

const data = vi.hoisted(() => ({ ledgers: [] as unknown[] }));
vi.mock('next/navigation', () => ({
  useRouter: () => ({ refresh: vi.fn(), push: vi.fn() }),
  usePathname: () => '/ledger/personal/plan',
  useSearchParams: () => new URLSearchParams(),
  notFound: () => {
    throw new Error('not found');
  },
  redirect: (to: string) => {
    throw new Error(`redirect ${to}`);
  },
}));
vi.mock('next/headers', () => ({ cookies: async () => new Map() }));
vi.mock('@barakah/ui/i18n/server', () => ({ getI18n: async () => ({ t: dictionaries.en }) }));
vi.mock('../../../../lib/ledger-data', () => ({
  getMe: async () => ({
    id: 'u',
    email: null,
    displayName: 'Nadia',
    locale: 'en',
    timezone: 'Asia/Dhaka',
  }),
  getLedgers: async () => data.ledgers,
  getSelectedHousehold: async () => 'gone',
}));
vi.mock('../../../../lib/month-view', () => ({ getEarliestMonth: async () => null }));
vi.mock('../../../../components/savings/month-close-gate', () => ({
  MonthCloseGate: vi.fn(() => null),
}));

const personal: LedgerSummary = { id: 'p', kind: 'personal', household: null, canWrite: true };
const home: LedgerSummary = {
  id: 'l',
  kind: 'household',
  household: { id: 'h', name: 'Home', ownerId: 'o', role: 'viewer' },
  canWrite: false,
};
const note = /You're not in a household right now/;

async function open(kind: string, ledgers: LedgerSummary[]) {
  data.ledgers = ledgers;
  const page = await LedgerLayout({ children: 'tab', params: Promise.resolve({ kind }) });
  render(<I18nProvider locale="en">{page}</I18nProvider>);
}

beforeEach(() => {
  document.cookie = 'barakah_onboarded=; path=/; max-age=0';
});
afterEach(cleanup);

it('tells someone without a household where to start or join one', async () => {
  await open('personal', [personal]);
  expect(screen.getByText(note)).toBeTruthy();
  expect(document.cookie).not.toContain('barakah_onboarded');
});

it('does not show the note to members, and remembers they are past onboarding', async () => {
  await open('personal', [personal, home]);
  expect(screen.queryByText(note)).toBeNull();
  expect(document.cookie).toContain('barakah_onboarded=1');
});

it('keeps the cookie the server set: Safari would cut a rewritten one to 7 days', async () => {
  document.cookie = 'barakah_onboarded=1; path=/';
  const write = vi.spyOn(document, 'cookie', 'set');
  await open('personal', [personal, home]);
  expect(write).not.toHaveBeenCalled();
  write.mockRestore();
});

it('sends a removed member who reloads the household ledger home', async () => {
  await expect(open('household', [personal])).rejects.toThrow('redirect /');
});

// In the layout, not in a tab: "later" lasts while they go from tab to tab.
it('asks to close the months of the open ledger that ended on their own clock', async () => {
  // Still November in UTC.
  vi.useFakeTimers({ now: new Date('2026-11-30T18:30:00Z') });
  const asked = () => vi.mocked(MonthCloseGate).mock.lastCall?.[0];
  await open('personal', [personal, home]);
  expect(asked()).toEqual({ ledgerId: 'p', currentMonth: '2026-12-01', canWrite: true });
  await open('household', [personal, home]);
  expect(asked()).toEqual({ ledgerId: 'l', currentMonth: '2026-12-01', canWrite: false });
  vi.useRealTimers();
});
