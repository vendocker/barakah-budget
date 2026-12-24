import { monthKey, resolveMonth, shiftMonth } from '@barakah/shared';

export interface ViewedMonth {
  /** The month on screen, YYYY-MM-01. */
  month: string;
  /** The months the arrows lead to; null at the edges. */
  prev: string | null;
  next: string | null;
  /** Query string that keeps the month in links; empty when the URL names none. */
  search: string;
}

/**
 * What `?m=` means for someone in `timezone`: any month from the `earliest` of the ledger (or this
 * month, if that is before it) to next month. Anything invalid or out of range is this month.
 */
export function viewedMonth(
  requested: string | null,
  timezone: string,
  earliest: string | null,
  now = new Date(),
): ViewedMonth {
  const current = monthKey(now, timezone);
  const bounds = {
    min: earliest && earliest < current ? earliest : current,
    max: shiftMonth(current, 1),
  };
  const month = resolveMonth(requested, bounds, current);
  return {
    month,
    prev: month > bounds.min ? shiftMonth(month, -1) : null,
    next: month < bounds.max ? shiftMonth(month, 1) : null,
    search: requested ? `?m=${month}` : '',
  };
}
