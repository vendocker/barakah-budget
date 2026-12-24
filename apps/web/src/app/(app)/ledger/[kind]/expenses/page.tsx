import type { Metadata } from 'next';
import { getI18n } from '@barakah/ui/i18n/server';
import { LedgerPage, type TabProps } from '../../../../../components/ledger/ledger-page';

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return { title: t.ledger.tabs.expenses };
}

/** Placeholder until plan 07 fills it. */
export default async function ExpensesPage(props: TabProps) {
  const { t } = await getI18n();
  return (
    <LedgerPage {...props}>
      {() => <h1 className="font-sans text-lg font-semibold">{t.ledger.tabs.expenses}</h1>}
    </LedgerPage>
  );
}
