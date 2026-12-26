// @vitest-environment jsdom
import { type LedgerStatus, type PlanItem, QUESTION_SOURCES } from '@barakah/shared';
import { I18nProvider } from '@barakah/ui/i18n/client';
import { cleanup, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  addPlanItem,
  deletePlanItem,
  getVerdict,
  saveVerdict,
  updatePlanItem,
} from '../../lib/plan-actions';
import { mockDialogs } from '../../test/dialogs';
import { ReligiousContentProvider } from '../religious-content';
import { PlanGroups } from './plan-groups';

// Ports dev-taki's PlanPage.test.tsx. Its two cases about waiting for the status have no
// counterpart: here the server sends the status with the page.
vi.mock('next/navigation', () => ({ useRouter: () => ({ refresh: vi.fn() }) }));
vi.mock('../../lib/plan-actions', () => ({
  addPlanItem: vi.fn(),
  deletePlanItem: vi.fn(),
  getVerdict: vi.fn(),
  saveVerdict: vi.fn(),
  updatePlanItem: vi.fn(),
}));

const status: LedgerStatus = {
  income: 1_000_000,
  plannedLeft: 200_000,
  spent: 0,
  availableNow: 1_000_000,
  saved: 1_000_000,
  savingGoal: 0,
};
const item = (id: string, changes: Partial<PlanItem> = {}): PlanItem => ({
  id,
  month: '2026-11-01',
  name: id,
  itemKey: id,
  quantity: '1',
  unitPriceMinor: 100_000,
  tier: 'necessity',
  excess: false,
  createdBy: null,
  createdAt: '2026-11-01T00:00:00.000Z',
  ...changes,
});
const rice = item('চাল', { quantity: '25', unitPriceMinor: 7_250 });

interface Props {
  ledgerId?: string;
  month?: string;
  canWrite?: boolean;
  items?: PlanItem[];
  status?: LedgerStatus;
}
function setup(props: Props = {}, religious = true) {
  const page = (p: Props) => (
    <I18nProvider locale="bn">
      <ReligiousContentProvider enabled={religious}>
        <PlanGroups
          ledgerId="L1"
          month="2026-11-01"
          canWrite
          items={[]}
          status={status}
          {...props}
          {...p}
        />
      </ReligiousContentProvider>
    </I18nProvider>
  );
  const { rerender } = render(page({}));
  return { show: (p: Props) => rerender(page(p)) };
}
const button = (name: string) => screen.getByRole<HTMLButtonElement>('button', { name });
const press = (name: string) => userEvent.click(button(name));
const field = (name: string) => screen.getByRole<HTMLInputElement>('textbox', { name });
const name = () => field('জিনিসের নাম');
const quantity = () => field('পরিমাণ');
const price = () => field('একক দাম');
const check = () => press('যাচাই করে যোগ করুন');
const alertText = () => screen.getByRole('alert').textContent;
async function fill(input: HTMLInputElement, text: string) {
  await userEvent.clear(input);
  if (text) await userEvent.type(input, text);
}

beforeEach(() => {
  mockDialogs();
  vi.mocked(getVerdict).mockResolvedValue(null);
  for (const action of [addPlanItem, deletePlanItem, saveVerdict, updatePlanItem]) {
    vi.mocked(action).mockResolvedValue({ ok: true });
  }
});
afterEach(() => {
  cleanup();
  vi.resetAllMocks();
});

describe('the plan', () => {
  it('groups the items in the order of spending, each with its total', () => {
    setup({
      items: [
        item('জামা', { tier: 'want', excess: true }),
        item('ভাড়া', { unitPriceMinor: 1_500_000 }),
        rice,
        item('বিল', { tier: 'need', quantity: '1.5' }),
      ],
      status: { ...status, savingGoal: 500_000 },
    });
    expect(screen.getAllByRole('heading', { level: 2 }).map((h) => h.textContent)).toEqual([
      'জরুরি৳১৬,৮১২.৫',
      'প্রয়োজনীয়৳১,৫০০',
      'জমানোর লক্ষ্য',
      'শখের৳১,০০০',
    ]);
    expect(screen.getAllByRole('listitem').map((r) => r.textContent)).toEqual([
      'ভাড়া১ × ৳১৫,০০০৳১৫,০০০',
      'চাল২৫ × ৳৭২.৫৳১,৮১২.৫',
      'বিল১.৫ × ৳১,০০০৳১,৫০০',
      'জামা১ × ৳১,০০০ · বেশি মনে হয়েছে৳১,০০০',
    ]);
    expect(screen.getByText('এই মাসের জমানোর লক্ষ্য').parentElement?.textContent).toContain('৳৫,০০০');
  });

  it('says when nothing is planned and there is no goal either', () => {
    const { show } = setup();
    const empty = 'এখনো কিছু পরিকল্পনা করা হয়নি। প্রথম জিনিসটি যোগ করুন।';
    expect(screen.getByText(empty)).toBeTruthy();
    show({ status: { ...status, savingGoal: 1 } });
    expect(screen.queryByText(empty)).toBeNull();
  });

  it('shows the Sahih Muslim 997 source for the spending order on tap', async () => {
    setup();
    await press('খরচের ক্রমের উৎস');
    const { citation = '' } = QUESTION_SOURCES.order;
    expect(screen.getByText(citation)).toBeTruthy();
    expect(citation).toContain('Muslim 997');
    expect(
      screen.getByText('আগে নিজের ও পরিবারের জরুরি প্রয়োজন, তারপর জমানো, শেষে শখ।'),
    ).toBeTruthy();
  });

  it('shows a viewer the items with nothing to change', () => {
    setup({ canWrite: false, items: [rice] });
    expect(screen.getByText('চাল')).toBeTruthy();
    expect(screen.getAllByRole('button').map((b) => b.getAttribute('aria-label'))).toEqual([
      'খরচের ক্রমের উৎস',
    ]);
  });
});

describe('adding an item', () => {
  it('asks the questions, then adds it with their verdict', async () => {
    setup();
    await press('জিনিস যোগ করুন');
    await userEvent.type(name(), ' চাল ');
    await fill(quantity(), '১.৫');
    await userEvent.type(price(), '৭৩');
    expect(screen.getByText('মোট ৳১০৯.৫')).toBeTruthy();
    expect(screen.getByText('যোগ করলে বাকি থাকবে ৳১,৮৯০.৫')).toBeTruthy();
    await check();
    expect(screen.getByText('চাল — ৳১০৯.৫')).toBeTruthy();
    await userEvent.click(await screen.findByRole('button', { name: 'হ্যাঁ' }));
    await press('হ্যাঁ');
    await press('হ্যাঁ');
    await press('নিশ্চিত করুন');
    expect(addPlanItem).toHaveBeenCalledWith('L1', {
      month: '2026-11-01',
      name: 'চাল',
      quantity: '1.5',
      unitPriceMinor: 7300,
      tier: 'necessity',
      excess: true,
    });
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(document.activeElement).toBe(button('জিনিস যোগ করুন'));
  });

  it('needs a name, a quantity above zero and a price', async () => {
    setup();
    await press('জিনিস যোগ করুন');
    await check();
    expect(alertText()).toBe('জিনিসের একটা নাম দিন।');
    expect(name().getAttribute('aria-invalid')).toBe('true');
    // The verdict of "." would have an address that means another page.
    await userEvent.type(name(), '.');
    await check();
    expect(alertText()).toBe('জিনিসের একটা নাম দিন।');
    await fill(name(), 'চাল');
    await fill(quantity(), '0');
    await check();
    expect(alertText()).toBe('সঠিক পরিমাণ লিখুন, যেমন ২।');
    expect(quantity().getAttribute('aria-invalid')).toBe('true');
    await fill(quantity(), '১.৫');
    await fill(price(), '৳');
    await check();
    expect(alertText()).toBe('সঠিক দাম লিখুন, যেমন ৫০০।');
    expect(price().getAttribute('aria-invalid')).toBe('true');
    await fill(price(), '৳৫');
    expect(screen.queryByRole('alert')).toBeNull();
    expect(getVerdict).not.toHaveBeenCalled();
    await check();
    expect(getVerdict).toHaveBeenCalledWith('L1', 'চাল');
  });

  it('comes back to the filled form when the questions are left', async () => {
    setup();
    await press('জিনিস যোগ করুন');
    await userEvent.type(name(), 'চাল');
    await userEvent.type(price(), '5');
    await check();
    await screen.findByRole('button', { name: 'হ্যাঁ' });
    await press('বন্ধ করুন');
    expect([name().value, quantity().value, price().value]).toEqual(['চাল', '1', '5']);
    expect(addPlanItem).not.toHaveBeenCalled();
  });

  it('comes back to the filled form when it could not be saved', async () => {
    vi.mocked(getVerdict).mockResolvedValue({
      itemKey: 'চাল',
      tier: 'necessity',
      answers: { halal: true, risk: true, excess: false },
      overrideReason: null,
    });
    vi.mocked(addPlanItem).mockRejectedValueOnce(new Error('offline'));
    setup();
    await press('জিনিস যোগ করুন');
    await userEvent.type(name(), 'চাল');
    await userEvent.type(price(), '5');
    await check();
    await userEvent.click(await screen.findByRole('button', { name: 'নিশ্চিত করুন' }));
    await waitFor(() => expect(alertText()).toBe('সংরক্ষণ করা যায়নি। আবার চেষ্টা করুন।'));
    expect(name().value).toBe('চাল');
  });

  it('drops an unsaved draft when the month or the ledger changes', async () => {
    const { show } = setup();
    await press('জিনিস যোগ করুন');
    await userEvent.type(name(), 'চাল');
    show({ month: '2026-12-01' });
    await press('জিনিস যোগ করুন');
    expect(name().value).toBe('');
    await userEvent.type(name(), 'ডাল');
    show({ month: '2026-12-01', ledgerId: 'L2' });
    await press('জিনিস যোগ করুন');
    expect(name().value).toBe('');
  });
});

describe('changing an item', () => {
  const row = () => within(screen.getAllByRole('listitem')[0] as HTMLElement);

  it('starts from the saved quantity and price and sends only what changed', async () => {
    setup({ items: [rice] });
    await press('সম্পাদনা: চাল');
    expect([quantity().value, price().value]).toEqual(['25', '72.5']);
    await fill(quantity(), '০');
    await press('সংরক্ষণ');
    expect(row().getByRole('alert').textContent).toBe('সঠিক পরিমাণ লিখুন, যেমন ২।');
    expect(updatePlanItem).not.toHaveBeenCalled();
    await fill(quantity(), '30');
    await press('সংরক্ষণ');
    // Not the price: someone else may have changed it since this page was loaded.
    expect(updatePlanItem).toHaveBeenCalledWith('L1', 'চাল', { quantity: '30' });
    await waitFor(() => expect(document.activeElement).toBe(button('সম্পাদনা: চাল')));
  });

  it('sends only the price when only the price changes', async () => {
    setup({ items: [item('সোনা', { quantity: '1.125' })] });
    await press('সম্পাদনা: সোনা');
    await fill(price(), '5');
    await press('সংরক্ষণ');
    expect(updatePlanItem).toHaveBeenCalledWith('L1', 'সোনা', { unitPriceMinor: 500 });
  });

  it('sends nothing when nothing changed', async () => {
    setup({ items: [rice] });
    await press('সম্পাদনা: চাল');
    await press('সংরক্ষণ');
    expect(updatePlanItem).not.toHaveBeenCalled();
    expect(document.activeElement).toBe(button('সম্পাদনা: চাল'));
  });

  it('deletes it, and moves the focus to the heading', async () => {
    const { show } = setup({ items: [rice] });
    await press('সম্পাদনা: চাল');
    await press('মুছুন');
    expect(deletePlanItem).toHaveBeenCalledWith('L1', 'চাল');
    show({ items: [] });
    await waitFor(() =>
      expect(document.activeElement).toBe(
        screen.getByRole('heading', { name: 'এই মাসের পরিকল্পনা' }),
      ),
    );
  });

  it('says so when it could not be saved', async () => {
    vi.mocked(deletePlanItem).mockResolvedValueOnce({ ok: false });
    setup({ items: [rice] });
    await press('সম্পাদনা: চাল');
    await press('মুছুন');
    await waitFor(() => expect(alertText()).toBe('সংরক্ষণ করা যায়নি। আবার চেষ্টা করুন।'));
  });
});

it('has no source for the spending order without reviewed religious content', () => {
  setup({}, false);
  expect(screen.queryByRole('button', { name: 'খরচের ক্রমের উৎস' })).toBeNull();
});
