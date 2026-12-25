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

/**
 * A tab of the ledger: the status of the month in the URL, then the tab's own part. `load` gets
 * what else the tab needs, while the month is loading.
 */
export async function LedgerPage<T = undefined>({
  params,
  searchParams,
  load,
  children,
  showStatusHeader = true,
}: TabProps & {
  load?: (ledgerId: string, month: string) => Promise<T>;
  children: (tab: { ledger: LedgerSummary; view: MonthView; data: T }) => ReactNode;
  showStatusHeader?: boolean;
}) {
  const [{ kind }, { m }, me] = await Promise.all([params, searchParams, getMe()]);
  const ledger = await openLedger(kind);
  const requested = typeof m === 'string' ? m : null;
  // Only a month in the URL can be out of range; this month never is.
  const earliest = requested === null ? null : await getEarliestMonth(ledger.id, me.timezone);
  const { month } = viewedMonth(requested, me.timezone, earliest);
  const [view, data] = await Promise.all([
    getMonthView(ledger.id, month),
    load?.(ledger.id, month) as Promise<T>,
  ]);
  return (
    <>
      {showStatusHeader && <StatusHeader status={view.status} />}
      {children({ ledger, view, data })}
    </>
  );
}
