// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react';
import { I18nProvider } from '@barakah/ui/i18n/client';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { AuthorName, Expense, TransferSide } from '@barakah/shared';
import { ExpensesPage } from './expenses-page';

vi.mock('next/navigation', () => ({ useRouter: () => ({ refresh: vi.fn() }) }));
vi.mock('next/link', () => ({
  default: ({ href, children, ...props }: React.AnchorHTMLAttributes<HTMLAnchorElement>) => (
    <a href={href} {...props}>
      {children}
    </a>
  ),
}));
vi.mock('../../lib/expense-actions', () => ({
  addTransfer: vi.fn().mockResolvedValue({ ok: true }),
}));
afterEach(cleanup);

const expenses: Expense[] = [
  {
    id: 'e1',
    spentOn: '2026-11-22',
    name: 'Rice',
    itemKey: 'rice',
    amountMinor: 65000,
    paymentMethod: 'bkash',
    planItemId: null,
    tier: 'need',
    createdBy: 'u2',
    createdAt: '2026-11-22T10:00:00.000Z',
  },
];
const transfers: TransferSide[] = [];
const authors: AuthorName[] = [{ userId: 'u2', displayName: 'Karim', isMember: false }];

function show(
  kind: 'personal' | 'household',
  transferLedgers: { personal: string; household: string } | null,
  canWrite = true,
  listExpenses = expenses,
  listTransfers = transfers,
) {
  render(
    <I18nProvider locale="en">
      <ExpensesPage
        kind={kind}
        month="2026-11-01"
        canWrite={canWrite}
        status={{
          income: 500_000,
          plannedLeft: 400_000,
          spent: 65_000,
          availableNow: 435_000,
          saved: 435_000,
          savingGoal: 0,
        }}
        expenses={listExpenses}
        transfers={listTransfers}
        authors={authors}
        timezone="Asia/Dhaka"
        transferLedgers={transferLedgers}
      />
    </I18nProvider>,
  );
}

describe('ExpensesPage', () => {
  it('groups expenses by date and preserves the former member author name', () => {
    show('household', null);
    expect(screen.getByText('Rice')).toBeTruthy();
    expect(screen.getByText(/Karim \(former member\)/)).toBeTruthy();
  });

  it('offers a full-screen expense link and transfers when a writable household exists', () => {
    show('household', { personal: 'P1', household: 'H1' });
    const addExpense = screen.getByRole('link', { name: 'Add expense' });
    expect(addExpense.getAttribute('href')).toBe('/ledger/household/expenses/new?m=2026-11-01');
    expect(screen.getByRole('button', { name: /Move money: My account/ })).toBeTruthy();
  });

  it.each(
    (['personal', 'household'] as const).flatMap((kind) =>
      (['empty', 'short', 'long'] as const).map((size) => ({ kind, size })),
    ),
  )('keeps the $kind $size list in its own scroll area above the action area', ({ kind, size }) => {
    const listExpenses =
      size === 'empty'
        ? []
        : size === 'short'
          ? expenses
          : Array.from({ length: 30 }, (_, index) => ({ ...expenses[0]!, id: `e${index}` }));
    const listTransfers: TransferSide[] =
      size === 'empty'
        ? []
        : [
            {
              id: 't1',
              direction: 'in',
              counterpartName: 'Partner',
              amountMinor: 100_000,
              transferredOn: '2026-11-22',
            },
          ];
    show(
      kind,
      kind === 'household' ? { personal: 'P1', household: 'H1' } : null,
      true,
      listExpenses,
      listTransfers,
    );

    const scrollArea = screen.getByTestId('expenses-scroll-region');
    const actionArea = screen.getByTestId('expenses-action-area');
    const addExpense = screen.getByRole('link', { name: 'Add expense' });
    expect(scrollArea.className).toContain('overflow-y-auto');
    expect(scrollArea.className).toContain('min-h-0');
    expect(actionArea.className).toContain('shrink-0');
    expect(actionArea.contains(addExpense)).toBe(true);
    expect(scrollArea.parentElement).toBe(actionArea.parentElement);
    expect(scrollArea.parentElement?.className).toContain('min-h-0');
    expect(scrollArea.parentElement?.className).toContain('flex-1');
    expect(addExpense.className).not.toContain('fixed');
    if (size === 'empty')
      expect(scrollArea.textContent).toContain('No spending logged this month yet.');
    else {
      expect(scrollArea.textContent).toContain('Rice');
      expect(scrollArea.textContent).toContain('Partner');
    }
  });

  it('does not offer a transfer without a partner household', () => {
    show('personal', null);
    expect(screen.queryByText('Move money')).toBeNull();
    expect(screen.getByRole('link', { name: 'Add expense' })).toBeTruthy();
  });

  it('hides expense and transfer write controls from a viewer', () => {
    show('household', { personal: 'P1', household: 'H1' }, false);
    expect(screen.queryByRole('link', { name: 'Add expense' })).toBeNull();
    expect(screen.queryByTestId('expenses-action-area')).toBeNull();
    expect(screen.queryByRole('button', { name: /Move money/ })).toBeNull();
    expect(screen.getByText('Rice')).toBeTruthy();
  });
});
