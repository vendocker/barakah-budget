// @vitest-environment jsdom
import type { MonthView } from '@barakah/shared';
import { I18nProvider } from '@barakah/ui/i18n/client';
import { bn } from '@barakah/ui/i18n/dictionaries';
import { act, cleanup, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  addIncomeLine,
  deleteIncomeLine,
  setSavingGoal,
  updateIncomeLine,
} from '../../lib/income-actions';
import { IncomeEditor } from './income-editor';

vi.mock('next/navigation', () => ({ useRouter: () => ({ refresh: vi.fn() }) }));
vi.mock('../../lib/income-actions', () => ({
  addIncomeLine: vi.fn(),
  deleteIncomeLine: vi.fn(),
  setSavingGoal: vi.fn(),
  updateIncomeLine: vi.fn(),
}));

const salary = { id: 's', label: 'বেতন', amountMinor: 3_800_050, kind: 'exact' as const };
const tuition = { id: 't', label: 'টিউশনি', amountMinor: 700_000, kind: 'average' as const };
const view: MonthView = {
  month: '2026-11-01',
  savingGoalMinor: 100_000,
  incomeLines: [],
  status: { income: 0, plannedLeft: 0, spent: 0, availableNow: 0, saved: 0, savingGoal: 100_000 },
  suggestedSavingGoalMinor: null,
  earliestMonth: '2026-11-01',
};

function setup(changes: Partial<MonthView> = {}, canWrite = true) {
  const page = (v: Partial<MonthView>, ledgerId = 'L1') => (
    <I18nProvider locale="bn">
      <IncomeEditor ledgerId={ledgerId} canWrite={canWrite} view={{ ...view, ...changes, ...v }} />
    </I18nProvider>
  );
  const { rerender } = render(page({}));
  return { show: (v: Partial<MonthView>, ledgerId?: string) => rerender(page(v, ledgerId)) };
}
const button = (name: string) => screen.getByRole('button', { name });
const press = (name: string) => userEvent.click(button(name));
const goal = () => screen.getByRole<HTMLInputElement>('textbox', { name: 'জমানোর লক্ষ্য' });
const label = () => screen.getByRole<HTMLInputElement>('textbox', { name: 'আয়ের নাম' });
const amount = () => screen.getByRole<HTMLInputElement>('textbox', { name: 'পরিমাণ' });
const alertText = () => screen.getByRole('alert').textContent;
async function fill(field: HTMLInputElement, text: string) {
  await userEvent.clear(field);
  if (text) await userEvent.type(field, text);
}

/** An action that answers when told to. */
function pending(action: typeof setSavingGoal | typeof addIncomeLine) {
  let answer: (result: { ok: boolean }) => void = () => {};
  vi.mocked(action as typeof setSavingGoal).mockReturnValueOnce(
    new Promise((resolve) => (answer = resolve)),
  );
  return (ok: boolean) => act(async () => answer({ ok }));
}

beforeEach(() => {
  for (const action of [addIncomeLine, deleteIncomeLine, setSavingGoal, updateIncomeLine]) {
    vi.mocked(action).mockResolvedValue({ ok: true });
  }
});
afterEach(() => {
  cleanup();
  vi.resetAllMocks();
});

describe('IncomeEditor', () => {
  it('drops an unsaved saving-goal draft when the month or the ledger changes', async () => {
    const { show } = setup();
    await fill(goal(), '9000');
    expect(goal().value).toBe('9000');

    show({ month: '2026-12-01' });
    expect(goal().value).toBe('1000');

    await press('আয় যোগ করুন');
    await userEvent.type(label(), 'বেতন');
    show({ month: '2026-12-01' }, 'L2');
    await press('আয় যোগ করুন');
    expect(label().value).toBe('');
    expect(goal().value).toBe('1000');
  });
});

describe('the list', () => {
  it('says when there is no income yet', () => {
    setup();
    expect(screen.getByText('এখনো কোনো আয় যোগ করা হয়নি।')).toBeTruthy();
  });

  it('shows each line with its amount and whether it is exact or an average', () => {
    setup({ incomeLines: [tuition, salary] });
    const rows = screen.getAllByRole('listitem').map((r) => r.textContent);
    expect(rows[0]).toBe('টিউশনিগড়৳৭,০০০');
    expect(rows[1]).toBe('বেতননির্দিষ্ট৳৩৮,০০০.৫');
  });

  it('shows a viewer the figures without anything to press', () => {
    setup({ incomeLines: [salary], suggestedSavingGoalMinor: 50_000 }, false);
    expect(screen.queryAllByRole('button')).toEqual([]);
    expect(goal().disabled).toBe(true);
  });
});

describe('adding a line', () => {
  it('sends the typed name, amount and kind, and closes the form', async () => {
    setup();
    await press('আয় যোগ করুন');
    expect(document.activeElement).toBe(label());
    await userEvent.type(label(), '  বেতন ');
    await userEvent.type(amount(), '১,২৫,০০০.৫');
    await press('গড়');
    expect(button('গড়').getAttribute('aria-pressed')).toBe('true');
    await press('আয় যোগ করুন');
    expect(addIncomeLine).toHaveBeenCalledWith('L1', {
      month: '2026-11-01',
      label: 'বেতন',
      amountMinor: 12_500_050,
      kind: 'average',
    });
    await waitFor(() => expect(screen.queryByRole('textbox', { name: 'আয়ের নাম' })).toBeNull());
    expect(document.activeElement).toBe(button('আয় যোগ করুন'));
  });

  it('asks for a name and a valid amount', async () => {
    setup();
    await press('আয় যোগ করুন');
    await press('আয় যোগ করুন');
    expect(alertText()).toBe('আয়ের একটা নাম দিন।');
    await userEvent.type(label(), 'বেতন');
    for (const wrong of ['', '-50', '1e5', '10000000000']) {
      await fill(amount(), wrong);
      await press('আয় যোগ করুন');
      expect(alertText()).toBe('সঠিক একটি অঙ্ক লিখুন, যেমন ৫০০০।');
      expect(amount().getAttribute('aria-invalid')).toBe('true');
    }
    expect(addIncomeLine).not.toHaveBeenCalled();
    await fill(amount(), '50');
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('keeps what was typed when it could not be saved', async () => {
    vi.mocked(addIncomeLine).mockRejectedValueOnce(new Error('offline'));
    setup();
    await press('আয় যোগ করুন');
    await userEvent.type(label(), 'বেতন');
    await userEvent.type(amount(), '5');
    await press('আয় যোগ করুন');
    await waitFor(() => expect(alertText()).toBe('সংরক্ষণ করা যায়নি। আবার চেষ্টা করুন।'));
    expect(label().value).toBe('বেতন');
  });

  it('shows the localized offline message and keeps the draft after a failed offline attempt', async () => {
    const online = Object.getOwnPropertyDescriptor(navigator, 'onLine');
    Object.defineProperty(navigator, 'onLine', { configurable: true, value: false });
    vi.mocked(addIncomeLine).mockRejectedValueOnce(new Error('offline'));
    try {
      setup();
      await press(bn.income.add);
      await userEvent.type(label(), 'Salary');
      await userEvent.type(amount(), '5');
      await press(bn.income.add);
      await waitFor(() => expect(alertText()).toBe(bn.errors.offline));
      expect([label().value, amount().value]).toEqual(['Salary', '5']);
      expect(addIncomeLine).toHaveBeenCalledTimes(1);
    } finally {
      if (online) Object.defineProperty(navigator, 'onLine', online);
      else Reflect.deleteProperty(navigator, 'onLine');
    }
  });

  it('is sent once, cannot be edited meanwhile, and keeps the focus when it fails', async () => {
    const answer = pending(addIncomeLine);
    setup();
    await press('আয় যোগ করুন');
    await userEvent.type(label(), 'বেতন');
    await userEvent.type(amount(), '5');
    await press('আয় যোগ করুন');
    await press('আয় যোগ করুন');
    expect(addIncomeLine).toHaveBeenCalledTimes(1);
    expect([label().readOnly, amount().readOnly]).toEqual([true, true]);
    await answer(false);
    expect(document.activeElement).toBe(button('আয় যোগ করুন'));
    expect(label().readOnly).toBe(false);
  });

  it('can be left without adding anything', async () => {
    setup();
    await press('আয় যোগ করুন');
    await press('বাদ দিন');
    expect(screen.queryByRole('textbox', { name: 'আয়ের নাম' })).toBeNull();
    expect(document.activeElement).toBe(button('আয় যোগ করুন'));
  });
});

describe('changing a line', () => {
  const edit = () =>
    userEvent.click(
      within(screen.getAllByRole('listitem')[0] as HTMLElement).getByRole('button', {
        name: 'সম্পাদনা: বেতন',
      }),
    );

  it('starts from the saved values and sends only what was changed', async () => {
    setup({ incomeLines: [salary] });
    await edit();
    expect([label().value, amount().value]).toEqual(['বেতন', '38000.5']);
    await fill(amount(), '40000');
    await press('সংরক্ষণ');
    expect(updateIncomeLine).toHaveBeenCalledWith('L1', 's', { amountMinor: 4_000_000 });
    await waitFor(() => expect(document.activeElement).toBe(button('সম্পাদনা: বেতন')));
  });

  it('sends nothing when nothing was changed', async () => {
    setup({ incomeLines: [salary] });
    await edit();
    await press('সংরক্ষণ');
    expect(updateIncomeLine).not.toHaveBeenCalled();
    expect(document.activeElement).toBe(button('সম্পাদনা: বেতন'));
  });

  it('says so when they may no longer change this budget', async () => {
    vi.mocked(updateIncomeLine).mockResolvedValueOnce({ ok: false, denied: true });
    setup({ incomeLines: [salary] });
    await edit();
    await fill(amount(), '40000');
    await press('সংরক্ষণ');
    await waitFor(() => expect(alertText()).toBe(bn.errors.noLongerAllowed));
  });

  it('deletes it', async () => {
    const { show } = setup({ incomeLines: [salary] });
    await edit();
    await press('মুছুন');
    expect(deleteIncomeLine).toHaveBeenCalledWith('L1', 's');
    show({ incomeLines: [] });
    await waitFor(() =>
      expect(document.activeElement).toBe(screen.getByRole('heading', { name: 'এই মাসের আয়' })),
    );
  });

  it('says so when deleting failed', async () => {
    vi.mocked(deleteIncomeLine).mockResolvedValueOnce({ ok: false });
    setup({ incomeLines: [salary] });
    await edit();
    await press('মুছুন');
    await waitFor(() => expect(alertText()).toBe('সংরক্ষণ করা যায়নি। আবার চেষ্টা করুন।'));
  });
});

describe('the saving goal', () => {
  it('is saved in paisa, and not when it is no amount', async () => {
    setup();
    await fill(goal(), '-50');
    await press('লক্ষ্য ঠিক করুন');
    expect(alertText()).toBe('সঠিক একটি অঙ্ক লিখুন, যেমন ৫০০০।');
    expect(setSavingGoal).not.toHaveBeenCalled();
    await fill(goal(), '৫,০০০');
    await press('লক্ষ্য ঠিক করুন');
    expect(setSavingGoal).toHaveBeenCalledWith('L1', '2026-11-01', 500_000);
  });

  it('can be the suggested one, offered only when it differs', async () => {
    const { show } = setup({ suggestedSavingGoalMinor: 450_000 });
    await press('পরামর্শ: ৳৪,৫০০');
    expect(setSavingGoal).toHaveBeenCalledWith('L1', '2026-11-01', 450_000);
    show({ savingGoalMinor: 450_000 });
    await waitFor(() => expect(screen.queryByText(/পরামর্শ/)).toBeNull());
    expect(goal().value).toBe('4500');
  });

  it('keeps what is typed while the one before is being saved', async () => {
    const answer = pending(setSavingGoal);
    setup();
    await fill(goal(), '5000');
    await press('লক্ষ্য ঠিক করুন');
    expect(document.activeElement).toBe(button('লক্ষ্য ঠিক করুন'));
    await fill(goal(), '6000');
    await answer(true);
    expect(goal().value).toBe('6000');
  });

  it('gets the focus from the suggestion, which goes once it is used', async () => {
    setup({ suggestedSavingGoalMinor: 450_000 });
    await press('পরামর্শ: ৳৪,৫০০');
    await waitFor(() => expect(document.activeElement).toBe(goal()));
  });
});
