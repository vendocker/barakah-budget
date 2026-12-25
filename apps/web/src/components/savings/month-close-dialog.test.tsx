// @vitest-environment jsdom
import type { CloseEntry, Sector, SectorKind } from '@barakah/shared';
import { I18nProvider } from '@barakah/ui/i18n/client';
import { cleanup, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import type { EntryResult } from '../../lib/expense-actions';
import { mockDialogs } from '../../test/dialogs';
import { MonthCloseDialog } from './month-close-dialog';

vi.mock('next/navigation', () => ({ useRouter: () => ({ refresh: vi.fn() }) }));

// Ports dev-taki's MonthCloseDialog.test.tsx, in paisa.
const s = (id: string, kind: SectorKind, splitPercent: number | null, name: string): Sector => ({
  id,
  kind,
  name,
  splitPercent,
  splitAmountMinor: null,
  targetMinor: null,
  sort: 0,
  balanceMinor: 0,
});
const sectors = [
  s('em', 'emergency', 40, 'জরুরি তহবিল'),
  s('sa', 'sadaqah', 10, 'সদকা'),
  s('in', 'investment', 30, 'হালাল বিনিয়োগ'),
  s('go', 'goal', 20, 'লক্ষ্য'),
  s('un', 'unallocated', null, 'অবণ্টিত'),
];
const CONFIRM = 'মাস বন্ধ করুন';

const onSubmit = vi.fn<(entries: CloseEntry[]) => Promise<EntryResult>>();
const onLater = vi.fn();
function setup(savedMinor: number) {
  const dialog = (props: { savedMinor: number; sectors: Sector[] }) => (
    <I18nProvider locale="bn">
      <MonthCloseDialog month="2026-10-01" onSubmit={onSubmit} onLater={onLater} {...props} />
    </I18nProvider>
  );
  const { rerender } = render(dialog({ savedMinor, sectors }));
  return {
    show: (props: { savedMinor?: number; sectors?: Sector[] }) =>
      rerender(dialog({ savedMinor, sectors, ...props })),
  };
}
const field = (name: string) => screen.getByRole<HTMLInputElement>('textbox', { name });
const button = (name: string) => screen.getByRole<HTMLButtonElement>('button', { name });
const press = (name: string) => userEvent.click(button(name));
const alertText = () => screen.getByRole('alert').textContent;
async function fill(name: string, text: string) {
  await userEvent.clear(field(name));
  if (text) await userEvent.type(field(name), text);
}

beforeEach(() => {
  mockDialogs();
  onSubmit.mockResolvedValue({ ok: true });
});
afterEach(() => {
  cleanup();
  vi.resetAllMocks();
});

it('is pre-filled from the split and submits those entries', async () => {
  setup(1_000_100);
  expect(screen.getByRole('dialog', { name: 'অক্টোবর ২০২৬ মাসের সঞ্চয় ভাগ করুন' })).toBeTruthy();
  expect(field('জরুরি তহবিল').value).toBe('4000');
  expect(field('অবণ্টিত').value).toBe('1');
  expect(screen.getByText(/পরামর্শ, শরয়ি বিধান নয়/)).toBeTruthy();
  await press(CONFIRM);
  expect(onSubmit).toHaveBeenCalledWith([
    { sectorId: 'em', amountMinor: 400_000 },
    { sectorId: 'sa', amountMinor: 100_000 },
    { sectorId: 'in', amountMinor: 300_000 },
    { sectorId: 'go', amountMinor: 200_000 },
    { sectorId: 'un', amountMinor: 100 },
  ]);
});

it('adds what is left to the unallocated sector, on top of what was typed there', async () => {
  setup(100_000);
  await fill('জরুরি তহবিল', '১০০');
  await fill('অবণ্টিত', '50');
  await fill('সদকা', '');
  expect(screen.getByText('বাকি ৳৩৫০ অবণ্টিত খাতে থাকবে, কিছু হারাবে না।')).toBeTruthy();
  expect(screen.getByText('ভাগ করা হয়েছে ৳৬৫০ / ৳১,০০০')).toBeTruthy();
  await press(CONFIRM);
  expect(onSubmit).toHaveBeenCalledWith([
    { sectorId: 'em', amountMinor: 10_000 },
    { sectorId: 'in', amountMinor: 30_000 },
    { sectorId: 'go', amountMinor: 20_000 },
    { sectorId: 'un', amountMinor: 40_000 },
  ]);
});

it('refuses to allocate more than was saved', async () => {
  setup(100_000);
  await fill('জরুরি তহবিল', '900');
  expect(alertText()).toBe('জমানোর চেয়ে ৳৫০০ বেশি ভাগ হয়েছে।');
  expect(button(CONFIRM).disabled).toBe(true);
});

it('refuses what is no amount', async () => {
  setup(100_000);
  await fill('জরুরি তহবিল', 'abc');
  expect(alertText()).toBe('সঠিক পরিমাণ লিখুন, যেমন ২০০০।');
  expect(button(CONFIRM).disabled).toBe(true);
});

it('lets a month with nothing saved be closed with no entries', async () => {
  setup(-20_000);
  const why = screen.getByText(/কোনো ব্যাপার নেই/);
  expect(screen.getByRole('dialog').getAttribute('aria-describedby')).toBe(why.id);
  expect(screen.queryByRole('textbox')).toBeNull();
  await press(CONFIRM);
  expect(onSubmit).toHaveBeenCalledWith([]);
});

it('"later" closes nothing', async () => {
  setup(100_000);
  await press('পরে করব');
  expect(onLater).toHaveBeenCalledTimes(1);
  expect(onSubmit).not.toHaveBeenCalled();
});

it('sends one close, however often it is pressed', async () => {
  let answer = (_: EntryResult) => {};
  onSubmit.mockReturnValue(new Promise((resolve) => (answer = resolve)));
  setup(100_000);
  await press(CONFIRM);
  await press(CONFIRM);
  await press('পরে করব');
  expect(onSubmit).toHaveBeenCalledTimes(1);
  expect(onLater).not.toHaveBeenCalled();
  answer({ ok: true });
  await waitFor(() => expect(button(CONFIRM).getAttribute('aria-disabled')).toBe('false'));
});

it('says why the month was not closed, and lets them try again', async () => {
  setup(100_000);
  for (const [result, text] of [
    [{ ok: false, code: 'month_not_ended' }, /এখনো শেষ হয়নি/],
    [{ ok: false, code: 'sector_not_in_ledger' }, /একটি খাত মুছে ফেলা হয়েছে/],
    [{ ok: false, denied: true, code: 'read_only' }, /আপনি আর বদলাতে পারবেন না/],
    [{ ok: false }, /মাস বন্ধ করা যায়নি/],
  ] as const) {
    onSubmit.mockResolvedValueOnce(result);
    await press(CONFIRM);
    await waitFor(() => expect(alertText()).toMatch(text));
  }
  onSubmit.mockRejectedValueOnce(new Error('offline'));
  await press(CONFIRM);
  await waitFor(() => expect(alertText()).toMatch(/মাস বন্ধ করা যায়নি/));
});

it('keeps what was typed when a sector is gone; its share is then left over', async () => {
  const { show } = setup(100_000);
  await fill('জরুরি তহবিল', '450');
  await fill('লক্ষ্য', '150');
  show({ sectors: sectors.filter((x) => x.id !== 'go') });
  expect(field('জরুরি তহবিল').value).toBe('450');
  expect(screen.queryByRole('textbox', { name: 'লক্ষ্য' })).toBeNull();
  await press(CONFIRM);
  expect(onSubmit).toHaveBeenCalledWith([
    { sectorId: 'em', amountMinor: 45_000 },
    { sectorId: 'sa', amountMinor: 10_000 },
    { sectorId: 'in', amountMinor: 30_000 },
    { sectorId: 'un', amountMinor: 15_000 },
  ]);
});

it('checks what was typed against the newest amount', () => {
  const { show } = setup(100_000);
  show({ savedMinor: 80_000 });
  expect(field('জরুরি তহবিল').value).toBe('400');
  expect(alertText()).toBe('জমানোর চেয়ে ৳২০০ বেশি ভাগ হয়েছে।');
  expect(button(CONFIRM).disabled).toBe(true);
});
