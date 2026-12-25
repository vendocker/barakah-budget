// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { StatusInput } from '@barakah/shared';
import { I18nProvider } from '@barakah/ui/i18n/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ExpenseForm } from './expense-form';
import { mockDialogs } from '../../test/dialogs';

vi.mock('next/navigation', () => ({ useRouter: () => ({ refresh: vi.fn() }) }));
vi.mock('../../lib/plan-actions', () => ({
  getVerdict: vi.fn().mockResolvedValue(null),
  saveVerdict: vi.fn().mockResolvedValue({ ok: true }),
}));
afterEach(cleanup);
beforeEach(mockDialogs);

const input: StatusInput = {
  incomeLines: [1_000_000],
  transfersIn: [],
  transfersOut: [],
  plannedTotals: [],
  expenses: [],
  savingGoal: 0,
};

function setup() {
  const onSave = vi.fn().mockResolvedValue({ ok: true });
  const user = userEvent.setup();
  render(
    <I18nProvider locale="en">
      <ExpenseForm
        ledgerId="L1"
        month="2026-11-01"
        input={input}
        statusLoading={false}
        planItems={[{ id: 'P1', name: 'Rice', tier: 'necessity' }]}
        timezone="Asia/Dhaka"
        now={new Date('2026-11-30T20:00:00Z')}
        onSave={onSave}
      />
    </I18nProvider>,
  );
  return { onSave, user };
}

describe('ExpenseForm', () => {
  it('defaults to the first day of a viewed earlier month', () => {
    setup();
    expect((screen.getByLabelText('Date') as HTMLInputElement).value).toBe('2026-11-01');
  });

  it('saves a linked plan item with its tier and does not open classification', async () => {
    const { onSave, user } = setup();
    await user.type(screen.getByLabelText('Amount'), '500');
    await user.selectOptions(screen.getByLabelText('Plan item'), 'P1');
    await user.click(screen.getByRole('button', { name: 'Add expense' }));
    await waitFor(() =>
      expect(onSave).toHaveBeenCalledWith({
        id: expect.any(String),
        spentOn: '2026-11-01',
        name: 'Rice',
        amountMinor: 50_000,
        paymentMethod: 'cash',
        planItemId: 'P1',
        tier: 'necessity',
      }),
    );
    expect(screen.queryByText('A short check before you buy')).toBeNull();
  });

  it('opens the expense classification sheet when no plan item is linked', async () => {
    const { onSave, user } = setup();
    await user.type(screen.getByLabelText('Amount'), '200');
    await user.type(screen.getByLabelText('Item name'), 'Headphones');
    await user.selectOptions(screen.getByLabelText('Plan item'), '');
    await user.click(screen.getByRole('button', { name: 'Add expense' }));
    expect(await screen.findByText('A short check before you buy')).toBeTruthy();
    expect(onSave).not.toHaveBeenCalled();
  });

  it('previews the reduced available amount', async () => {
    const { user } = setup();
    await user.type(screen.getByLabelText('Amount'), '200');
    expect(screen.getByText(/After this you can still spend/).textContent).toContain('9,800');
  });

  it('does not show the viewed-month balance for an expense dated in another month', async () => {
    const { user } = setup();
    await user.type(screen.getByLabelText('Amount'), '200');
    const date = screen.getByLabelText('Date');
    fireEvent.change(date, { target: { value: '2026-12-01' } });
    expect(screen.queryAllByText(/After this you can still spend/)).toHaveLength(0);
  });

  it('does not show the viewed-month balance in classification for a different expense month', async () => {
    const { user } = setup();
    await user.type(screen.getByLabelText('Amount'), '200');
    await user.type(screen.getByLabelText('Item name'), 'Headphones');
    fireEvent.change(screen.getByLabelText('Date'), { target: { value: '2026-12-01' } });
    await user.click(screen.getByRole('button', { name: 'Add expense' }));
    expect(await screen.findByText('A short check before you buy')).toBeTruthy();
    expect(screen.queryAllByText(/After this you can still spend/)).toHaveLength(0);
  });
});

it('drops a selected item when leaving the viewed month', async () => {
  const { user } = setup();
  await user.selectOptions(screen.getByLabelText('Plan item'), 'P1');
  const date = screen.getByLabelText('Date');
  fireEvent.change(date, { target: { value: '2026-12-02' } });
  expect(screen.queryByLabelText('Plan item')).toBeNull();
  fireEvent.change(date, { target: { value: '2026-11-12' } });
  expect((screen.getByLabelText('Plan item') as HTMLSelectElement).value).toBe('');
});
it('preserves the typed amount and name when another partner removes the item', async () => {
  const { user, onSave } = setup();
  onSave.mockResolvedValueOnce({ ok: false, code: 'plan_item_not_found' });
  await user.type(screen.getByLabelText('Amount'), '500');
  await user.selectOptions(screen.getByLabelText('Plan item'), 'P1');
  await user.click(screen.getByRole('button', { name: 'Add expense' }));
  expect((await screen.findByRole('alert')).textContent).toContain('removed');
  expect((screen.getByLabelText('Amount') as HTMLInputElement).value).toBe('500');
  expect((screen.getByLabelText('Item name') as HTMLInputElement).value).toBe('Rice');
});
it('retries the classified expense without another questionnaire', async () => {
  const { user, onSave } = setup();
  onSave.mockResolvedValueOnce({ ok: false });
  await user.type(screen.getByLabelText('Amount'), '400');
  await user.type(screen.getByLabelText('Item name'), 'Tea');
  const submit = () => user.click(screen.getByRole('button', { name: 'Add expense' }));
  await submit();
  for (const name of ['Yes', 'No', 'No', 'No', 'Confirm'])
    await user.click(await screen.findByRole('button', { name }));
  await screen.findByRole('alert');
  await submit();
  await waitFor(() => expect(onSave).toHaveBeenCalledTimes(2));
  expect(onSave.mock.calls[0]).toEqual(onSave.mock.calls[1]);
});

it('shows a negative balance without blocking the expense', async () => {
  const { user, onSave } = setup();
  await user.type(screen.getByLabelText('Amount'), '11000');
  await user.selectOptions(screen.getByLabelText('Plan item'), 'P1');
  expect(screen.getByText(/After this you can still spend/).textContent).toMatch(/[−-]৳1,000/);
  await user.click(screen.getByRole('button', { name: 'Add expense' }));
  await waitFor(() => expect(onSave).toHaveBeenCalledTimes(1));
});
