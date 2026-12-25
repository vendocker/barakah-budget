// @vitest-environment jsdom
import type { Sector } from '@barakah/shared';
import { I18nProvider } from '@barakah/ui/i18n/client';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { getClosedMonths, getMonths, getSaved, getSectors } from '../../lib/month-close';
import { closeMonth } from '../../lib/savings-actions';
import { mockDialogs } from '../../test/dialogs';
import { MonthCloseGate } from './month-close-gate';

vi.mock('next/navigation', () => ({ useRouter: () => ({ refresh: vi.fn() }) }));

// Ports dev-taki's MonthCloseGate.test.tsx.
vi.mock('../../lib/month-close', () => ({
  getMonths: vi.fn(),
  getClosedMonths: vi.fn(),
  getSectors: vi.fn(),
  getSaved: vi.fn(),
}));
vi.mock('../../lib/savings-actions', () => ({ closeMonth: vi.fn() }));

const s = (id: string, kind: Sector['kind'], name: string): Sector => ({
  id,
  kind,
  name,
  splitPercent: null,
  splitAmountMinor: null,
  targetMinor: null,
  sort: 0,
  balanceMinor: 0,
});
const unallocated = s('un', 'unallocated', 'অবণ্টিত');
const trip = s('tr', 'custom', 'Trip');
const title = (month: string) => `Allocate ${month} savings`;
const CONFIRM = 'Close the month';

interface Options {
  /** Null when they cannot be loaded. */
  months: string[] | null;
  closed?: string[];
  canWrite?: boolean;
}
function setup({ months, closed = [], canWrite = true }: Options) {
  vi.mocked(getMonths).mockResolvedValue(months);
  vi.mocked(getClosedMonths).mockResolvedValue(closed);
  render(
    <I18nProvider locale="en">
      <MonthCloseGate ledgerId="L" currentMonth="2026-11-01" canWrite={canWrite} />
    </I18nProvider>,
  );
}
const dialog = (month: string) => screen.findByRole('dialog', { name: title(month) });
const press = (name: string) => userEvent.click(screen.getByRole('button', { name }));
const field = (name: string) => screen.getByRole<HTMLInputElement>('textbox', { name });
/** The first questions are answered. */
const settled = () => new Promise((resolve) => setTimeout(resolve, 20));
const calls = () =>
  [getMonths, getClosedMonths, getSectors, getSaved].map((f) => vi.mocked(f).mock.calls.length);

beforeEach(() => {
  mockDialogs();
  vi.mocked(getSectors).mockResolvedValue([trip, unallocated]);
  vi.mocked(getSaved).mockResolvedValue(100_000);
  vi.mocked(closeMonth).mockResolvedValue({ ok: true });
});
afterEach(() => {
  cleanup();
  vi.resetAllMocks();
});

it('opens for a writer when an ended month has no close row', async () => {
  setup({ months: ['2026-10-01', '2026-11-01'] });
  await dialog('October 2026');
  expect(getSaved).toHaveBeenCalledWith('L', '2026-10-01');
});

it('never opens for a viewer, and asks nothing', async () => {
  setup({ months: ['2026-10-01'], canWrite: false });
  await settled();
  expect(screen.queryByRole('dialog')).toBeNull();
  expect(calls()).toEqual([0, 0, 0, 0]);
});

it('does not open for the current month alone, and asks for nothing else', async () => {
  setup({ months: ['2026-11-01'] });
  await settled();
  expect(screen.queryByRole('dialog')).toBeNull();
  expect(calls()).toEqual([1, 1, 0, 0]);
});

it('does not open for a month already closed', async () => {
  setup({ months: ['2026-10-01'], closed: ['2026-10-01'] });
  await settled();
  expect(screen.queryByRole('dialog')).toBeNull();
  expect(calls()).toEqual([1, 1, 0, 0]);
});

it('stays away when the months or the amount cannot be loaded', async () => {
  vi.mocked(getSaved).mockResolvedValue(null);
  setup({ months: ['2026-10-01'] });
  await settled();
  expect(screen.queryByRole('dialog')).toBeNull();
});

it('asks for the earliest month first, then for the next after each close', async () => {
  setup({ months: ['2026-10-01', '2026-08-01', '2026-11-01', '2026-09-01'] });
  for (const [month, name] of [
    ['2026-08-01', 'August 2026'],
    ['2026-09-01', 'September 2026'],
    ['2026-10-01', 'October 2026'],
  ] as const) {
    await dialog(name);
    await press(CONFIRM);
    expect(closeMonth).toHaveBeenLastCalledWith('L', month, [
      { sectorId: 'un', amountMinor: 100_000 },
    ]);
  }
  await waitFor(() => expect(document.querySelector('dialog')).toBeNull());
  expect(closeMonth).toHaveBeenCalledTimes(3);
});

it('"later" puts one month off until the page is opened again', async () => {
  setup({ months: ['2026-09-01', '2026-10-01'] });
  await dialog('September 2026');
  await press('Later');
  await dialog('October 2026');
  await press('Later');
  await waitFor(() => expect(document.querySelector('dialog')).toBeNull());
  expect(closeMonth).not.toHaveBeenCalled();

  cleanup();
  setup({ months: ['2026-09-01', '2026-10-01'] });
  await dialog('September 2026');
});

it('loads the amount again when the window gets the focus back', async () => {
  setup({ months: ['2026-10-01'] });
  await dialog('October 2026');
  await userEvent.type(field('Trip'), '{Backspace}300');
  vi.mocked(getSaved).mockResolvedValue(90_000);
  fireEvent.focus(window);
  await screen.findByText(/You saved ৳900 this month/);
  expect(field('Trip').value).toBe('300');
  expect(screen.getByRole('alert').textContent).toBe('৳400 more than you saved is allocated.');

  // Not reachable just now: what is on screen stays.
  vi.mocked(getSaved).mockResolvedValue(null);
  fireEvent.focus(window);
  await settled();
  expect(screen.getByText(/You saved ৳900 this month/)).toBeTruthy();
});

it('can be closed after everything that was saved has been spent meanwhile', async () => {
  setup({ months: ['2026-10-01'] });
  await dialog('October 2026');
  vi.mocked(getSaved).mockResolvedValue(-100);
  fireEvent.focus(window);
  await screen.findByText(/Nothing was set aside this month/);
  await press(CONFIRM);
  expect(closeMonth).toHaveBeenCalledWith('L', '2026-10-01', []);
});

it('says so when the month turns out to be closed, as after a lost answer', async () => {
  setup({ months: ['2026-10-01'] });
  await dialog('October 2026');
  vi.mocked(closeMonth).mockRejectedValueOnce(new Error('offline'));
  await press(CONFIRM);
  await screen.findByText('Could not close the month. Please try again.');
  vi.mocked(closeMonth).mockResolvedValueOnce({ ok: false, code: 'month_already_closed' });
  await press(CONFIRM);
  await screen.findByRole('dialog', { name: 'October 2026 is already closed' });
  expect(screen.queryByRole('dialog', { name: title('October 2026') })).toBeNull();
  await press('OK');
  await waitFor(() => expect(document.querySelector('dialog')).toBeNull());
});

it('loads the sectors again when one was deleted, and keeps what was typed', async () => {
  const goal = s('go', 'custom', 'Bike');
  vi.mocked(getSectors).mockResolvedValue([trip, goal, unallocated]);
  setup({ months: ['2026-10-01'] });
  await dialog('October 2026');
  await userEvent.clear(field('Unallocated'));
  await userEvent.type(field('Trip'), '{Backspace}300');
  await userEvent.type(field('Bike'), '{Backspace}200');
  vi.mocked(getSectors).mockResolvedValue([trip, unallocated]);
  vi.mocked(closeMonth).mockResolvedValueOnce({ ok: false, code: 'sector_not_in_ledger' });
  await press(CONFIRM);
  await screen.findByText(/A sector was deleted/);
  expect(screen.queryByRole('textbox', { name: 'Bike' })).toBeNull();
  expect(field('Trip').value).toBe('300');
  await press(CONFIRM);
  expect(closeMonth).toHaveBeenLastCalledWith('L', '2026-10-01', [
    { sectorId: 'tr', amountMinor: 30_000 },
    { sectorId: 'un', amountMinor: 70_000 },
  ]);
});

it('asks after all when what could not be loaded can be, once they are back', async () => {
  setup({ months: null });
  await settled();
  vi.mocked(getMonths).mockResolvedValue(['2026-10-01']);
  vi.mocked(getSaved).mockResolvedValue(null);
  fireEvent.focus(window);
  await settled();
  expect(screen.queryByRole('dialog')).toBeNull();
  vi.mocked(getSaved).mockResolvedValue(100_000);
  fireEvent.focus(window);
  await dialog('October 2026');
});

it('does not start the dialog afresh while a close is on its way', async () => {
  setup({ months: ['2026-10-01'] });
  await dialog('October 2026');
  let answer = (_: { ok: boolean }) => {};
  vi.mocked(closeMonth).mockReturnValue(new Promise((resolve) => (answer = resolve)));
  // One refresh is still loading when they confirm, another comes after.
  let amount = (_: number) => {};
  vi.mocked(getSaved).mockReturnValueOnce(new Promise((resolve) => (amount = resolve)));
  fireEvent.focus(window);
  await press(CONFIRM);
  vi.mocked(getSaved).mockResolvedValue(-100);
  fireEvent.focus(window);
  amount(-100);
  await settled();
  await press(CONFIRM);
  expect(closeMonth).toHaveBeenCalledTimes(1);
  expect(screen.queryByText(/Nothing was set aside/)).toBeNull();
  answer({ ok: true });
  await waitFor(() => expect(document.querySelector('dialog')).toBeNull());
});

it('shows the newest amount when an older answer comes last', async () => {
  setup({ months: ['2026-10-01'] });
  await dialog('October 2026');
  let older = (_: number) => {};
  vi.mocked(getSaved).mockReturnValueOnce(new Promise((resolve) => (older = resolve)));
  fireEvent.focus(window);
  vi.mocked(getSaved).mockResolvedValue(90_000);
  fireEvent.focus(window);
  await screen.findByText(/You saved ৳900 this month/);
  older(80_000);
  await settled();
  expect(screen.getByText(/You saved ৳900 this month/)).toBeTruthy();
});
