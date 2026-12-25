import type { Metadata } from 'next';
import { getI18n } from '@barakah/ui/i18n/server';
import { LedgerPage, type TabProps } from '../../../../../components/ledger/ledger-page';
import { SectorList } from '../../../../../components/savings/sector-list';
import { getSavings } from '../../../../../lib/sectors';

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return { title: t.ledger.tabs.savings };
}

export default function SavingsPage(props: TabProps) {
  return (
    <LedgerPage {...props} load={getSavings}>
      {({ ledger, view, data }) => (
        <SectorList ledgerId={ledger.id} month={view.month} {...data} canWrite={ledger.canWrite} />
      )}
    </LedgerPage>
  );
}
