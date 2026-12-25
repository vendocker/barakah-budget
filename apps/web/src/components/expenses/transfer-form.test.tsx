// @vitest-environment jsdom
import { cleanup, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { I18nProvider } from '@barakah/ui/i18n/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { TransferForm } from './transfer-form';
import { mockDialogs } from '../../test/dialogs';

vi.mock('next/navigation', () => ({ useRouter: () => ({ refresh: vi.fn() }) }));
afterEach(cleanup);
beforeEach(mockDialogs);

function setup(otherFirst = '2026-11-01') {
  const onSave = vi.fn().mockResolvedValue({ ok: true });
  const user = userEvent.setup();
  render(
    <I18nProvider locale="en">
      <TransferForm
        personalLedgerId="PERSONAL"
        otherFirst={otherFirst}
        householdLedgerId="HOUSE"
        month="2026-11-01"
        timezone="Asia/Dhaka"
        now={new Date('2026-12-30T10:00:00Z')}
        onSave={onSave}
      />
    </I18nProvider>,
  );
  return { onSave, user };
}

describe('TransferForm', () => {
  it('defaults to personal to household and uses the viewed month date', async () => {
    const { onSave, user } = setup();
    await user.click(screen.getByRole('button', { name: /Move money: My account/ }));
    expect((screen.getByLabelText('Date') as HTMLInputElement).value).toBe('2026-11-01');
    await user.type(screen.getByLabelText('Amount'), '2000');
    await user.click(screen.getByRole('button', { name: 'Move money' }));
    await waitFor(() =>
      expect(onSave).toHaveBeenCalledWith({
        id: expect.any(String),
        fromLedgerId: 'PERSONAL',
        toLedgerId: 'HOUSE',
        amountMinor: 200_000,
        transferredOn: '2026-11-01',
      }),
    );
  });

  it('can reverse the direction', async () => {
    const { onSave, user } = setup();
    await user.click(screen.getByRole('button', { name: /Move money: My account/ }));
    await user.click(screen.getByRole('button', { name: 'Household → My account' }));
    await user.type(screen.getByLabelText('Amount'), '500');
    await user.click(screen.getByRole('button', { name: 'Move money' }));
    await waitFor(() =>
      expect(onSave).toHaveBeenCalledWith(
        expect.objectContaining({
          fromLedgerId: 'HOUSE',
          toLedgerId: 'PERSONAL',
          amountMinor: 50_000,
        }),
      ),
    );
  });

  it('rejects zero or invalid amounts', async () => {
    const { onSave, user } = setup();
    await user.click(screen.getByRole('button', { name: /Move money: My account/ }));
    await user.type(screen.getByLabelText('Amount'), '0');
    await user.click(screen.getByRole('button', { name: 'Move money' }));
    expect(screen.getByRole('alert').textContent).toContain('Amount must be more than zero');
    expect(onSave).not.toHaveBeenCalled();
  });
});

it('reuses the id after a lost response and rotates it after success', async () => {
  const { onSave, user } = setup();
  onSave.mockRejectedValueOnce(new Error('offline'));
  const open = async () => {
    await user.click(screen.getByRole('button', { name: /Move money: My account/ }));
    await user.type(screen.getByLabelText('Amount'), '10');
  };
  const send = () => user.click(screen.getByRole('button', { name: 'Move money' }));
  await open();
  await send();
  await screen.findByRole('alert');
  await send();
  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
  await open();
  await send();
  await waitFor(() => expect(onSave).toHaveBeenCalledTimes(3));
  const ids = onSave.mock.calls.map(([body]) => body.id);
  expect(ids[1]).toBe(ids[0]);
  expect(ids[2]).not.toBe(ids[1]);
});
it('sends one request while a transfer is pending', async () => {
  const { onSave, user } = setup();
  let complete!: () => void;
  onSave.mockImplementationOnce(
    () =>
      new Promise((resolve) => {
        complete = () => resolve({ ok: true });
      }),
  );
  await user.click(screen.getByRole('button', { name: /Move money: My account/ }));
  await user.type(screen.getByLabelText('Amount'), '10');
  await user.dblClick(screen.getByRole('button', { name: 'Move money' }));
  expect(onSave).toHaveBeenCalledTimes(1);
  complete();
  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
});

it('limits transfers to dates available to both ledgers', async () => {
  const { user } = setup('2026-12-01');
  await user.click(screen.getByRole('button', { name: /Move money: My account/ }));
  const input = screen.getByLabelText('Date') as HTMLInputElement;
  expect(input.min).toBe('2026-12-01');
  expect(input.max).toBe('2027-01-31');
  expect(input.value).toBe(input.min);
});
it('explains an id conflict without resending the changed amount', async () => {
  const { user, onSave } = setup();
  onSave.mockResolvedValueOnce({ ok: false, code: 'id_taken' });
  await user.click(screen.getByRole('button', { name: /Move money: My account/ }));
  await user.type(screen.getByLabelText('Amount'), '40');
  await user.click(screen.getByRole('button', { name: 'Move money' }));
  expect((await screen.findByRole('alert')).textContent).toContain('first entry was saved');
  expect(onSave).toHaveBeenCalledTimes(1);
});
