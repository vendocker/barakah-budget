import { monthKey, type MonthView, MonthViewSchema } from '@barakah/shared';
import { cache } from 'react';
import { serverGet } from './server-api';

/**
 * A month of a ledger. Asking for it opens it for someone who may write, so pass only months that
 * `viewedMonth` allows. cache(): the layout and the page share one fetch per request.
 */
export const getMonthView = cache((ledgerId: string, month: string): Promise<MonthView> =>
  serverGet(`/ledgers/${encodeURIComponent(ledgerId)}/months/${month}`, MonthViewSchema),
);

/** The first month of a ledger, null when none was opened. Read from this month, which may be. */
export async function getEarliestMonth(ledgerId: string, timezone: string): Promise<string | null> {
  return (await getMonthView(ledgerId, monthKey(new Date(), timezone))).earliestMonth;
}
