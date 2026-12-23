'use client';

import { useSearchParams } from 'next/navigation';
import { type ViewedMonth, viewedMonth } from '../../lib/viewed-month';

/** The month in the URL, on the clock of the signed-in user. */
export function useViewedMonth(timezone: string): ViewedMonth {
  return viewedMonth(useSearchParams().get('m'), timezone);
}
