import type { LedgerSummary } from '@barakah/shared';
import { I18nProvider } from '@barakah/ui/i18n/client';
import type { ReactElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { BottomNav } from './bottom-nav';
import { LedgerSwitch } from './ledger-switch';
import { MonthBar } from './month-bar';

const nav = vi.hoisted(() => ({ pathname: '/ledger/household/plan', search: '' }));
vi.mock('next/navigation', () => ({
  useRouter: () => ({ refresh: vi.fn() }),
  usePathname: () => nav.pathname,
  useSearchParams: () => new URLSearchParams(nav.search),
}));

const html = (el: ReactElement, locale: 'en' | 'bn' = 'en') =>
  renderToStaticMarkup(<I18nProvider locale={locale}>{el}</I18nProvider>);
const links = (markup: string) => [...markup.matchAll(/href="([^"]*)"/g)].map((m) => m[1]);

beforeEach(() => {
  vi.useFakeTimers({ now: new Date('2026-12-10T06:00:00Z') });
  nav.pathname = '/ledger/household/plan';
  nav.search = '';
});
afterEach(() => {
  vi.useRealTimers();
});

describe('BottomNav', () => {
  test('links the four tabs of the current ledger and marks the open one', () => {
    nav.pathname = '/ledger/personal/savings';
    const markup = html(<BottomNav kind="personal" timezone="Asia/Dhaka" earliest={null} />);
    expect(links(markup)).toEqual(
      ['plan', 'expenses', 'savings', 'income'].map((t) => `/ledger/personal/${t}`),
    );
    expect(markup.match(/aria-current="page"/g)).toHaveLength(1);
    expect(markup).toMatch(/<a[^>]*aria-current="page"[^>]*href="\/ledger\/personal\/savings"/);
  });

  test('keeps the month', () => {
    nav.search = 'm=2027-01-01';
    expect(
      links(html(<BottomNav kind="household" timezone="Asia/Dhaka" earliest={null} />))[1],
    ).toBe('/ledger/household/expenses?m=2027-01-01');
  });
});

describe('MonthBar', () => {
  test('names the month in the language of the user', () => {
    expect(html(<MonthBar timezone="Asia/Dhaka" earliest={null} />)).toContain('December 2026');
    expect(html(<MonthBar timezone="Asia/Dhaka" earliest={null} />, 'bn')).toContain(
      'ডিসেম্বর ২০২৬',
    );
  });

  test('stops at the current month and the one after it, keeping the arrow focusable', () => {
    const disabled = (markup: string) => {
      expect(markup).not.toContain(' disabled=""');
      return [...markup.matchAll(/<button([^>]*)>/g)].map((m) =>
        (m[1] ?? '').includes('aria-disabled="true"'),
      );
    };
    expect(disabled(html(<MonthBar timezone="Asia/Dhaka" earliest={null} />))).toEqual([
      true,
      false,
    ]);
    nav.search = 'm=2027-01-01';
    expect(disabled(html(<MonthBar timezone="Asia/Dhaka" earliest={null} />))).toEqual([
      false,
      true,
    ]);
  });
});

test('a past month of the ledger stays in the arrows and the links', () => {
  nav.search = 'm=2026-11-01';
  const at = { timezone: 'Asia/Dhaka', earliest: '2026-11-01' };
  const bar = html(<MonthBar {...at} />);
  expect(bar).toContain('November 2026');
  expect(bar.match(/aria-disabled="true"/g)).toHaveLength(1);
  expect(links(html(<BottomNav kind="household" {...at} />))[3]).toBe(
    '/ledger/household/income?m=2026-11-01',
  );
  expect(links(html(<LedgerSwitch kind="personal" hasHousehold {...at} />))[0]).toBe(
    '/ledger/household/plan?m=2026-11-01',
  );
});

describe('LedgerSwitch', () => {
  test('switches between the household and the personal ledger, keeping the month', () => {
    nav.search = 'm=2027-01-01';
    const markup = html(
      <LedgerSwitch kind="household" hasHousehold timezone="Asia/Dhaka" earliest={null} />,
    );
    expect(links(markup)).toEqual([
      '/ledger/household/plan?m=2027-01-01',
      '/ledger/personal/plan?m=2027-01-01',
    ]);
  });

  test('hides the household half without a household', () => {
    const markup = html(
      <LedgerSwitch kind="personal" hasHousehold={false} timezone="Asia/Dhaka" earliest={null} />,
    );
    expect(links(markup)).toEqual(['/ledger/personal/plan']);
  });
});

describe('ledger rows of the menu', () => {
  const household = (id: string, role: 'partner' | 'viewer'): LedgerSummary => ({
    id: `l-${id}`,
    kind: 'household',
    household: { id, name: `Home ${id}`, ownerId: 'o', role },
    canWrite: role === 'partner',
  });

  test('every household and the personal ledger, viewers marked, the open one current', async () => {
    const { LedgerList } = await import('./ledger-list');
    const personal: LedgerSummary = { id: 'p', kind: 'personal', household: null, canWrite: true };
    const markup = html(
      <LedgerList
        ledgers={[personal, household('a', 'partner'), household('b', 'viewer')]}
        currentId="l-b"
        onSelect={() => {}}
      />,
    );
    const rows = markup.split('<button').slice(1);
    expect(rows).toHaveLength(3);
    expect(rows[0]).toContain('Home a');
    expect(rows[1]).toContain('Home b (view only)');
    expect(rows[1]).toContain('aria-current="true"');
    expect(rows[2]).toContain('My account');
    expect(markup.match(/aria-current/g)).toHaveLength(1);
  });

  test('stay focusable while one is opening', async () => {
    const { LedgerList } = await import('./ledger-list');
    const markup = html(
      <LedgerList
        ledgers={[household('a', 'partner')]}
        currentId="p"
        disabled
        onSelect={() => {}}
      />,
    );
    expect(markup).toContain('aria-disabled="true"');
    expect(markup).not.toContain(' disabled=""');
  });
});

test('the menu leads to the household members', async () => {
  const { MembersLink } = await import('./app-menu');
  const markup = html(<MembersLink />, 'bn');
  expect(links(markup)).toEqual(['/settings/household']);
  expect(markup).toContain('সংসারের সদস্য');
});

test('the menu leads to the reminders', async () => {
  const { RemindersLink } = await import('./app-menu');
  const markup = html(<RemindersLink />, 'bn');
  expect(links(markup)).toEqual(['/settings/reminders']);
  expect(markup).toContain('স্মরণ করিয়ে দেওয়া');
});
