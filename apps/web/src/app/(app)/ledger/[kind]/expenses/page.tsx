import { getEarliestMonth } from '../../../../../lib/month-view';
import type { Metadata } from 'next';
import { getI18n } from '@barakah/ui/i18n/server';
import { ExpensesPage } from '../../../../../components/expenses/expenses-page';
import { LedgerPage, type TabProps } from '../../../../../components/ledger/ledger-page';
import { getExpensesPageData } from '../../../../../lib/expenses';

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return { title: t.ledger.tabs.expenses };
}

export default function ExpensesTab(props: TabProps) {
  return (
    <LedgerPage {...props} load={getExpensesPageData} showStatusHeader={false}>
      {async ({ ledger, view, data }) => {
        const partnerHousehold = data.ledgers.find((item) => item.household?.role === 'partner');
        const personal = data.ledgers.find((item) => item.kind === 'personal');
        const canTransfer = Boolean(
          partnerHousehold?.household &&
          personal &&
          (ledger.kind === 'personal' || ledger.id === partnerHousehold.id),
        );
        const other = ledger.kind === 'personal' ? partnerHousehold : personal;
        const otherFirst =
          canTransfer && other ? await getEarliestMonth(other.id, data.me.timezone) : null;
        return (
          <ExpensesPage
            kind={ledger.kind}
            month={view.month}
            status={view.status}
            expenses={data.expenses}
            transfers={data.transfers}
            authors={data.authors}
            timezone={data.me.timezone}
            canWrite={ledger.canWrite}
            transferLedgers={
              canTransfer && personal && partnerHousehold
                ? {
                    personal: personal.id,
                    household: partnerHousehold.id,
                    first: view.earliestMonth,
                    otherFirst,
                  }
                : null
            }
          />
        );
      }}
    </LedgerPage>
  );
}
