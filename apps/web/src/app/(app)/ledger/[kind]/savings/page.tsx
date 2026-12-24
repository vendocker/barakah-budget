import type { Metadata } from 'next';
import { getI18n } from '@barakah/ui/i18n/server';
import { LedgerPage, type TabProps } from '../../../../../components/ledger/ledger-page';
import { SectorList } from '../../../../../components/savings/sector-list';
import { getSectors } from '../../../../../lib/sectors';

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return { title: t.ledger.tabs.savings };
}

export default function SavingsPage(props: TabProps) {
  return (
    <LedgerPage {...props} load={getSectors}>
      {({ ledger, view, data: sectors }) => (
        <SectorList
          ledgerId={ledger.id}
          month={view.month}
          sectors={sectors}
          canWrite={ledger.canWrite}
        />
      )}
    </LedgerPage>
  );
}
