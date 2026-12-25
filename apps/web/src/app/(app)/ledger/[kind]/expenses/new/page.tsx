import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { statusInputOf } from '@barakah/shared';
import { X } from 'lucide-react';
import { getI18n } from '@barakah/ui/i18n/server';
import { ExpenseForm } from '../../../../../../components/expenses/expense-form';
import { getMe } from '../../../../../../lib/ledger-data';
import { getEarliestMonth, getMonthView } from '../../../../../../lib/month-view';
import { addExpense } from '../../../../../../lib/expense-actions';
import { getExpensesPageData } from '../../../../../../lib/expenses';
import { openLedger } from '../../../../../../lib/open-ledger';
import { viewedMonth } from '../../../../../../lib/viewed-month';

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return { title: t.expenses.add };
}

export default async function AddExpensePage({
  params,
  searchParams,
}: {
  params: Promise<{ kind: string }>;
  searchParams: Promise<{ m?: string | string[] }>;
}) {
  const [{ kind }, { m }, me] = await Promise.all([params, searchParams, getMe()]);
  const ledger = await openLedger(kind);
  if (!ledger.canWrite) notFound();
  const requested = typeof m === 'string' ? m : null;
  const earliest = await getEarliestMonth(ledger.id, me.timezone);
  const { month } = viewedMonth(requested, me.timezone, earliest);
  const [view, data, { t }] = await Promise.all([
    getMonthView(ledger.id, month),
    getExpensesPageData(ledger.id, month),
    getI18n(),
  ]);
  return (
    <section className="fixed inset-0 z-40 mx-auto flex min-h-dvh w-full max-w-[480px] flex-col overflow-y-auto bg-background">
      <header className="flex h-[69px] shrink-0 items-center gap-2 border-0 border-b border-solid border-border px-4 py-3">
        <Link
          href={`/ledger/${ledger.kind}/expenses?m=${month}`}
          aria-label={t.common.cancel}
          className="flex size-11 items-center justify-center rounded-full text-foreground no-underline"
        >
          <X aria-hidden="true" className="size-5" />
        </Link>
        <h1 className="font-sans text-lg leading-6! font-semibold">{t.expenses.add}</h1>
      </header>
      <div className="flex flex-1 flex-col">
        <ExpenseForm
          key={`${ledger.id}:${month}`}
          ledgerId={ledger.id}
          month={month}
          earliest={earliest}
          input={statusInputOf(view.status)}
          statusLoading={false}
          planItems={data.planItems.map(({ id, name, tier }) => ({ id, name, tier }))}
          timezone={me.timezone}
          onSave={addExpense.bind(null, ledger.id)}
        />
      </div>
    </section>
  );
}
