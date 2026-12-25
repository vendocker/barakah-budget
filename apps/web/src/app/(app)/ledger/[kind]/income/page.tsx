import type { Metadata } from 'next';
import { getI18n } from '@barakah/ui/i18n/server';
import { IncomeEditor } from '../../../../../components/ledger/income-editor';
import { LedgerPage, type TabProps } from '../../../../../components/ledger/ledger-page';

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return { title: t.ledger.tabs.income };
}

export default function IncomePage(props: TabProps) {
  return (
    <LedgerPage {...props}>
      {({ ledger, view }) => (
        <IncomeEditor ledgerId={ledger.id} view={view} canWrite={ledger.canWrite} />
      )}
    </LedgerPage>
  );
}
