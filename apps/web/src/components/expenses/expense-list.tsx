'use client';

import type { AuthorName, Expense, TransferSide } from '@barakah/shared';
import { formatTaka } from '@barakah/shared';
import { useI18n } from '@barakah/ui/i18n/client';
import { MethodBadge } from './method-badge';

export function ExpenseList({
  expenses,
  transfers,
  authors,
  household,
}: {
  expenses: Expense[];
  transfers: TransferSide[];
  authors: AuthorName[];
  household: boolean;
}) {
  const { t, locale, fmt } = useI18n();
  const names = new Map(authors.map((author) => [author.userId, author]));
  const days = new Map<string, Expense[]>();
  for (const expense of expenses) {
    const group = days.get(expense.spentOn);
    if (group) group.push(expense);
    else days.set(expense.spentOn, [expense]);
  }

  return (
    <>
      <h2 className="mt-1 font-sans text-lg leading-6! font-semibold">{t.expenses.title}</h2>
      {expenses.length === 0 ? (
        <p className="text-sm text-muted-foreground">{t.expenses.empty}</p>
      ) : (
        <div className="overflow-hidden rounded-2xl border border-solid border-border bg-card">
          {[...days].map(([date, items]) => (
            <section key={date} aria-label={fmt.date(date)}>
              <h3 className="border-0 border-t border-solid border-border px-3.5 py-2 text-[13px] leading-[18px]! text-muted-foreground first:border-t-0">
                {fmt.date(date)}
              </h3>
              <ul className="m-0 list-none p-0">
                {items.map((expense) => {
                  const author = expense.createdBy ? names.get(expense.createdBy) : undefined;
                  const by = household
                    ? author
                      ? author.isMember
                        ? author.displayName
                        : t.expenses.formerMember(author.displayName)
                      : t.expenses.unknownAuthor
                    : null;
                  return (
                    <li
                      key={expense.id}
                      className="flex items-center gap-3 border-0 border-t border-solid border-border px-3.5 py-3 first:border-t-0"
                    >
                      <MethodBadge method={expense.paymentMethod} />
                      <div className="min-w-0 flex-1">
                        <p className="wrap-break-word text-[15px] leading-[22px]! font-medium">
                          {expense.name}
                        </p>
                        <p className="text-[13px] leading-[18px]! text-muted-foreground">
                          {t.expenses.method[expense.paymentMethod]} ·{' '}
                          {t.classify.tier[expense.tier]}
                          {by ? ` · ${t.expenses.loggedBy(by)}` : ''}
                        </p>
                      </div>
                      <b className="shrink-0 font-sans text-[15px] font-semibold text-spending">
                        −{formatTaka(expense.amountMinor, locale)}
                      </b>
                    </li>
                  );
                })}
              </ul>
            </section>
          ))}
        </div>
      )}

      {transfers.length > 0 && (
        <section className="flex flex-col gap-2">
          <h3 className="text-sm font-semibold text-muted-foreground">{t.transfer.listTitle}</h3>
          <ul className="m-0 flex list-none flex-col gap-2 p-0">
            {transfers.map((transfer) => {
              const name = transfer.counterpartName ?? t.transfer.unknownName;
              const text =
                transfer.direction === 'in'
                  ? t.transfer.in(name, formatTaka(transfer.amountMinor, locale))
                  : t.transfer.out(name, formatTaka(transfer.amountMinor, locale));
              return (
                <li key={transfer.id} className="rounded-2xl bg-card px-3.5 py-3 text-sm">
                  <p>{text}</p>
                  <p className="mt-1 text-xs text-muted-foreground">
                    {fmt.date(transfer.transferredOn)}
                  </p>
                </li>
              );
            })}
          </ul>
        </section>
      )}
    </>
  );
}
