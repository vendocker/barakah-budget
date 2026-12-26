import { expect, it, vi } from 'vitest';
import { dictionaries } from '@barakah/ui/i18n/dictionaries';
import Page from './page';

const data = vi.hoisted(() => ({ id: 'original', canWrite: false, save: vi.fn() }));
vi.mock('next/navigation', () => ({
  notFound: () => {
    throw new Error('not found');
  },
}));
vi.mock('@barakah/ui/i18n/server', () => ({ getI18n: async () => ({ t: dictionaries.en }) }));
vi.mock('../../../../../../lib/ledger-data', () => ({
  getMe: async () => ({ timezone: 'Asia/Dhaka' }),
}));
vi.mock('../../../../../../lib/open-ledger', () => ({
  openLedger: async () => ({ kind: 'household', id: data.id, canWrite: data.canWrite }),
}));
vi.mock('../../../../../../lib/expenses', () => ({
  getExpensesPageData: async () => ({ planItems: [] }),
}));
vi.mock('../../../../../../lib/expense-actions', () => ({ addExpense: data.save }));
vi.mock('../../../../../../lib/month-view', () => ({
  getEarliestMonth: async () => null,
  getMonthView: async () => ({ status: { income: 0, spent: 0, savingGoal: 0, plannedLeft: 0 } }),
}));
vi.mock('../../../../../../components/expenses/expense-form', () => ({ ExpenseForm: () => null }));
const open = () =>
  Page({ params: Promise.resolve({ kind: 'household' }), searchParams: Promise.resolve({}) });

it('refuses direct access to the new expense form for viewers', async () => {
  data.canWrite = false;
  await expect(open()).rejects.toThrow('not found');
});

it('binds the save to the ledger that opened the page', async () => {
  data.canWrite = true;
  data.id = 'original';
  const page = await open();
  data.id = 'other';
  const form = page.props.children[1].props.children;
  await form.props.onSave({ name: 'Rice' });
  expect(data.save).toHaveBeenCalledWith('original', { name: 'Rice' });
});
