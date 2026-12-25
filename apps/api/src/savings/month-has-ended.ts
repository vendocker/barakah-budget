import { monthKey } from '@barakah/shared';

/** Whether a month is over at `at` on the clock of a time zone (dev-taki's `month_has_ended`). */
export function monthHasEnded(month: string, timeZone: string, at: Date): boolean {
  return month < monthKey(at, timeZone);
}
