import type { LedgerSummary, MonthView } from '@barakah/shared';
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
  return <LedgerPage {...props}>{(tab) => <Plan {...tab} />}</LedgerPage>;
}

async function Plan({ ledger, view }: { ledger: LedgerSummary; view: MonthView }) {
  return (
    <PlanGroups
      ledgerId={ledger.id}
      month={view.month}
      items={await getPlanItems(ledger.id, view.month)}
      status={view.status}
      canWrite={ledger.canWrite}
    />
  );
}
