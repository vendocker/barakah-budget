import type { Metadata } from 'next';
import { AccountForm } from '../../../components/ledger/account-form';
import { ArchiveButton } from '../../../components/ledger/archive-button';
import { Card, EmptyState, PageHeader, StatCard } from '../../../components/ui/blocks';
import { Money } from '../../../components/ui/money';
import { getI18n } from '@barakah/ui/i18n/server';
import { translateDataName } from '../../../i18n/translate';
import { getAccounts, getLedger } from '../../../lib/ledger-data';

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return { title: t.meta.accounts };
}

export default async function AccountsPage() {
  const [ledger, { t }] = await Promise.all([getLedger(), getI18n()]);
  const A = t.accounts;
  const accounts = await getAccounts(ledger.id);
  const currency = ledger.currencyCode;
  const active = accounts.filter((a) => !a.archived);
  const archived = accounts.filter((a) => a.archived);
  const total = active.reduce((s, a) => s + a.balanceMinor, 0);

  return (
    <>
      <PageHeader
        eyebrow={t.common.budgetEyebrow(translateDataName(ledger.name, t))}
        title={t.meta.accounts}
        description={A.intro}
      />
      <div className="split">
        <div className="stack">
          {active.length === 0 ? (
            <EmptyState title={A.empty}>
              <p>{A.emptyBody}</p>
            </EmptyState>
          ) : (
            <section aria-label={A.activeLabel} className="grid-cards">
              <StatCard
                accent
                label={t.dashboard.totalBalance}
                value={<Money minor={total} currency={currency} />}
              />
              {active.map((a) => (
                <article key={a.id} className="card stat">
                  <div className="cluster" style={{ justifyContent: 'space-between' }}>
                    <span className="badge">{t.accountTypes[a.type]}</span>
                    <ArchiveButton
                      path={`/ledgers/${ledger.id}/accounts/${a.id}`}
                      archived={false}
                      name={a.name}
                    />
                  </div>
                  <h2>{a.name}</h2>
                  <span className="stat-value">
                    <Money minor={a.balanceMinor} currency={currency} />
                  </span>
                  <span className="stat-note">
                    {A.opening} <Money minor={a.openingBalanceMinor} currency={currency} />
                  </span>
                </article>
              ))}
            </section>
          )}

          {archived.length > 0 && (
            <Card title={A.archivedTitle} labelledBy="archived-accounts">
              <p className="muted" style={{ marginBottom: '0.5rem' }}>
                {A.archivedBody}
              </p>
              <ul className="list">
                {archived.map((a) => (
                  <li key={a.id} className="list-item">
                    <span className="list-item-main">
                      <span className="list-item-title">{a.name}</span>
                      <span className="list-item-meta">{t.accountTypes[a.type]}</span>
                    </span>
                    <span className="cluster">
                      <Money minor={a.balanceMinor} currency={currency} />
                      <ArchiveButton
                        path={`/ledgers/${ledger.id}/accounts/${a.id}`}
                        archived
                        name={a.name}
                      />
                    </span>
                  </li>
                ))}
              </ul>
            </Card>
          )}
        </div>
        <Card title={A.add} labelledBy="add-account-title">
          <AccountForm ledgerId={ledger.id} currency={currency} />
        </Card>
      </div>
    </>
  );
}
