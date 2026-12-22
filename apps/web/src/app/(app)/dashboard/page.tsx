import type { Metadata } from 'next';
import Link from 'next/link';
import { TransactionForm } from '../../../components/ledger/transaction-form';
import { TransactionsTable } from '../../../components/ledger/transactions-table';
import { Card, EmptyState, PageHeader, StatCard } from '../../../components/ui/blocks';
import { Money } from '../../../components/ui/money';
import { getI18n } from '@barakah/ui/i18n/server';
import { translateDataName } from '../../../i18n/translate';
import {
  getAccounts,
  getAllTransactions,
  getCategories,
  getLedger,
  getMe,
  getTransactionPage,
} from '../../../lib/ledger-data';
import { monthRange, summarize } from '../../../lib/summary';

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return { title: t.meta.overview };
}

export default async function DashboardPage() {
  const [user, ledger, { t, fmt }] = await Promise.all([getMe(), getLedger(), getI18n()]);
  const D = t.dashboard;
  const now = new Date();
  const month = monthRange(now);
  const monthLabel = fmt.month(now);
  const [accounts, categories, recent, monthTx] = await Promise.all([
    getAccounts(ledger.id),
    getCategories(ledger.id),
    getTransactionPage(ledger.id, {}, 8),
    getAllTransactions(ledger.id, { from: month.from, to: month.to }),
  ]);

  const currency = ledger.currencyCode;
  const active = accounts.filter((a) => !a.archived);
  const total = active.reduce((sum, a) => sum + a.balanceMinor, 0);
  const m = summarize(monthTx.items);
  const firstName = user.name.split(/\s+/)[0] ?? user.name;

  return (
    <>
      <PageHeader
        eyebrow={t.common.budgetEyebrow(translateDataName(ledger.name, t))}
        title={D.greeting(firstName)}
        description={D.intro(monthLabel)}
        actions={
          <Link href="/transactions" className="btn btn--secondary">
            {D.allTransactions}
          </Link>
        }
      />

      <section aria-label={D.summaryLabel} className="grid-cards">
        <StatCard
          accent
          label={D.totalBalance}
          value={<Money minor={total} currency={currency} />}
          note={D.acrossAccounts(active.length)}
        />
        <StatCard
          label={D.incomeIn(monthLabel)}
          value={<Money minor={m.incomeMinor} currency={currency} tone="income" />}
        />
        <StatCard
          label={D.spendingIn(monthLabel)}
          value={<Money minor={m.expenseMinor} currency={currency} tone="expense" />}
        />
        <StatCard
          label={D.netMonth}
          value={<Money minor={m.netMinor} currency={currency} />}
          note={monthTx.complete ? D.txCount(fmt.count(m.count), m.count) : D.capped}
        />
      </section>

      <div className="split">
        <div className="stack">
          <Card
            title={D.recent}
            labelledBy="recent-title"
            action={<Link href="/transactions">{t.common.viewAll}</Link>}
          >
            {recent.items.length === 0 ? (
              <EmptyState title={D.nothingYet}>
                <p>{D.nothingYetBody}</p>
              </EmptyState>
            ) : (
              <TransactionsTable
                ledgerId={ledger.id}
                currency={currency}
                items={recent.items}
                accounts={accounts}
                categories={categories}
                caption={D.recentCaption}
              />
            )}
          </Card>
          <Card
            title={D.accounts}
            labelledBy="accounts-title"
            action={<Link href="/accounts">{t.common.manage}</Link>}
          >
            {active.length === 0 ? (
              <EmptyState title={D.noAccounts}>
                <p>{D.noAccountsBody}</p>
                <Link href="/accounts" className="btn btn--sm">
                  {D.addAccount}
                </Link>
              </EmptyState>
            ) : (
              <ul className="list">
                {active.map((a) => (
                  <li key={a.id} className="list-item">
                    <span className="list-item-main">
                      <span className="list-item-title">{a.name}</span>
                      <span className="list-item-meta">{t.accountTypes[a.type]}</span>
                    </span>
                    <Money minor={a.balanceMinor} currency={currency} />
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </div>
        <Card title={D.quickAdd} labelledBy="quick-add-title">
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
