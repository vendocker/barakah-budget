import type { Metadata } from 'next';
import { getI18n } from '@barakah/ui/i18n/server';
import { LedgerPage, type TabProps } from '../../../../../components/ledger/ledger-page';
import { PlanGroups } from '../../../../../components/plan/plan-groups';
import { getPlanItems } from '../../../../../lib/plan-items';

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return { title: t.ledger.tabs.plan };
}

export default function PlanPage(props: TabProps) {
  return (
    <LedgerPage {...props} load={getPlanItems}>
      {({ ledger, view, data: items }) => (
        <PlanGroups
          ledgerId={ledger.id}
          month={view.month}
          items={items}
          status={view.status}
          canWrite={ledger.canWrite}
        />
      )}
    </LedgerPage>
  );
}
