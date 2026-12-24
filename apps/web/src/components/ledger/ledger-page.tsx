import type { LedgerSummary, MonthView } from '@barakah/shared';
import type { ReactNode } from 'react';
import { getMe } from '../../lib/ledger-data';
import { getEarliestMonth, getMonthView } from '../../lib/month-view';
import { openLedger } from '../../lib/open-ledger';
import { viewedMonth } from '../../lib/viewed-month';
import { StatusHeader } from './status-header';

/** What Next.js gives the page of a tab. */
export interface TabProps {
  params: Promise<{ kind: string }>;
  searchParams: Promise<{ m?: string | string[] }>;
}

/** A tab of the ledger: the status of the month in the URL, then the tab's own part. */
export async function LedgerPage({
  params,
  searchParams,
  children,
}: TabProps & { children: (tab: { ledger: LedgerSummary; view: MonthView }) => ReactNode }) {
  const [{ kind }, { m }, me] = await Promise.all([params, searchParams, getMe()]);
  const ledger = await openLedger(kind);
  const earliest = await getEarliestMonth(ledger.id, me.timezone);
  const { month } = viewedMonth(typeof m === 'string' ? m : null, me.timezone, earliest);
  const view = await getMonthView(ledger.id, month);
  return (
    <>
      <StatusHeader status={view.status} />
      {children({ ledger, view })}
    </>
  );
}
