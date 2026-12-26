import { monthKey, localDate } from '@barakah/shared';

/** Today in the user's zone, or the first day of the month they have open. */
export function defaultEntryDate(now: Date, timeZone: string, viewedMonth?: string): string {
  if (viewedMonth && viewedMonth !== monthKey(now, timeZone)) return viewedMonth;
  return localDate(now, timeZone);
}
