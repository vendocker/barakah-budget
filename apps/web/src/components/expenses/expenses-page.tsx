'use client';

import {
  formatTaka,
  type AuthorName,
  type Expense,
  type LedgerKind,
  type LedgerStatus,
  type TransferSide,
} from '@barakah/shared';
import { useI18n } from '@barakah/ui/i18n/client';
import { Plus } from 'lucide-react';
import Link from 'next/link';
import { addTransfer } from '../../lib/expense-actions';
import { ExpenseList } from './expense-list';
import { TransferForm } from './transfer-form';

export function ExpensesPage({
  kind,
  month,
  status,
  expenses,
  transfers,
  authors,
  timezone,
  transferLedgers,
  canWrite,
}: {
  kind: LedgerKind;
  month: string;
  status: LedgerStatus;
  expenses: Expense[];
  transfers: TransferSide[];
  authors: AuthorName[];
  timezone: string;
  transferLedgers: {
    personal: string;
    household: string;
    first?: string | null;
    otherFirst?: string | null;
  } | null;
  canWrite: boolean;
}) {
  const { t, locale } = useI18n();
  return (
    <div className="expenses-page flex min-h-0 flex-1 flex-col gap-3.5">
      <dl className="m-0 grid grid-cols-2 gap-2.5">
        <div className="rounded-2xl border border-solid border-border bg-card p-3.5">
          <dt className="text-[13px] leading-[18px]! text-muted-foreground">{t.status.spent}</dt>
          <dd className="m-0 mt-1 font-sans text-[22px] leading-[30px]! font-semibold text-spending">
            {formatTaka(status.spent, locale)}
          </dd>
        </div>
        <div className="rounded-2xl border border-solid border-border bg-card p-3.5">
          <dt className="text-[13px] leading-[18px]! text-muted-foreground">
            {t.status.availableNow}
          </dt>
          <dd className="m-0 mt-1 font-sans text-[22px] leading-[30px]! font-semibold text-heading">
            {formatTaka(status.availableNow, locale)}
          </dd>
        </div>
      </dl>
      {canWrite && transferLedgers && (
        <TransferForm
          key={`transfer:${transferLedgers.personal}:${transferLedgers.household}:${month}`}
          personalLedgerId={transferLedgers.personal}
          householdLedgerId={transferLedgers.household}
          month={month}
          timezone={timezone}
          first={transferLedgers.first}
          otherFirst={transferLedgers.otherFirst}
          onSave={addTransfer}
        />
      )}
      <div
        data-testid="expenses-scroll-region"
        className="min-h-0 flex-1 overflow-y-auto overscroll-contain"
      >
        <ExpenseList
          expenses={expenses}
          transfers={transfers}
          authors={authors}
          household={kind === 'household'}
        />
      </div>
      {canWrite && (
        <div data-testid="expenses-action-area" className="flex shrink-0 justify-center">
          <Link
            href={`/ledger/${kind}/expenses/new?m=${month}`}
            aria-label={t.expenses.add}
            className="mx-auto flex h-14 w-fit max-w-[480px] items-center gap-2 rounded-full bg-primary px-5 font-sans text-[15px] font-semibold text-primary-foreground no-underline shadow-lg"
          >
            <Plus aria-hidden="true" className="size-5" />
            {t.expenses.add}
          </Link>
        </div>
      )}
    </div>
  );
}
