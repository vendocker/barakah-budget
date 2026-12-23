import type { Metadata } from 'next';
import Link from 'next/link';
import { TransactionFilters } from '../../../components/ledger/transaction-filters';
import { TransactionForm } from '../../../components/ledger/transaction-form';
import { TransactionsTable } from '../../../components/ledger/transactions-table';
import { Card, EmptyState, PageHeader } from '../../../components/ui/blocks';
import { Money } from '../../../components/ui/money';
import { getI18n } from '@barakah/ui/i18n/server';
import { translateDataName } from '../../../i18n/translate';
import { filtersToQuery, parseTransactionFilters } from '../../../lib/filters';
import {
  getAccounts,
  getCategories,
  getLedger,
  getTransactionPage,
} from '../../../lib/ledger-data';
import { summarize } from '../../../lib/summary';

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return { title: t.meta.transactions };
}

const PAGE_SIZE = 25;
const FILTER_LABEL = {
  from: 'from',
  to: 'to',
  accountId: 'account',
  categoryId: 'category',
  cursor: 'cursor',
} as const;

export default async function TransactionsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { filters, invalid } = parseTransactionFilters(await searchParams);
  const [ledger, { t }] = await Promise.all([getLedger(), getI18n()]);
  const T = t.transactions;
  const [accounts, categories, page] = await Promise.all([
    getAccounts(ledger.id),
    getCategories(ledger.id),
    getTransactionPage(ledger.id, filters, PAGE_SIZE),
  ]);
  const currency = ledger.currencyCode;
  const { cursor, ...withoutCursor } = filters;
  const filtered = Object.keys(withoutCursor).length > 0;
  const shown = summarize(page.items);

  return (
    <>
      <PageHeader
        eyebrow={t.common.budgetEyebrow(translateDataName(ledger.name, t))}
        title={t.meta.transactions}
        description={T.intro}
      />

      <div className="split">
        <div className="stack">
          <Card>
            <TransactionFilters filters={filters} accounts={accounts} categories={categories} />
            {invalid.length > 0 && (
              <p className="field-error" role="status" style={{ marginTop: '0.75rem' }}>
                {T.invalidFilters(invalid.map((k) => T.filters[FILTER_LABEL[k]]).join(', '))}
              </p>
            )}
          </Card>

          <Card
            title={filtered ? T.matching : T.all}
            labelledBy="tx-title"
            action={
              page.items.length > 0 && (
                <span className="cluster" style={{ gap: '0.5rem', fontSize: '0.85rem' }}>
                  <Money minor={shown.incomeMinor} currency={currency} kind="INCOME" />
                  <Money minor={shown.expenseMinor} currency={currency} kind="EXPENSE" />
                  <span className="faint">{T.onPage}</span>
                </span>
              )
            }
          >
            {page.items.length === 0 ? (
              <EmptyState title={filtered ? T.noMatch : T.noneYet}>
                {filtered ? (
                  <Link href="/transactions">{T.clearFilters}</Link>
                ) : (
                  <p>{T.noneYetBody}</p>
                )}
              </EmptyState>
            ) : (
              <TransactionsTable
                ledgerId={ledger.id}
                currency={currency}
                items={page.items}
                accounts={accounts}
                categories={categories}
                caption={filtered ? T.filteredCaption : T.all}
              />
            )}
            {(cursor || page.nextCursor) && (
              <nav aria-label={T.pages} className="cluster pager">
                {cursor ? (
                  <Link
                    href={`/transactions?${filtersToQuery(withoutCursor)}`}
                    className="btn btn--ghost btn--sm"
                  >
                    {T.newest}
                  </Link>
                ) : (
                  <span />
                )}
                {page.nextCursor && (
                  <Link
                    href={`/transactions?${filtersToQuery({ ...withoutCursor, cursor: page.nextCursor })}`}
                    className="btn btn--secondary btn--sm"
                  >
                    {T.older}
                  </Link>
                )}
              </nav>
            )}
          </Card>
        </div>

        <Card title={T.add} labelledBy="add-tx-title">
          <TransactionForm
            ledgerId={ledger.id}
            currency={currency}
            accounts={accounts}
            categories={categories}
          />
        </Card>
      </div>
    </>
  );
}
