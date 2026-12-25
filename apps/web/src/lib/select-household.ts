'use server';

import { cookies } from 'next/headers';
import { HOUSEHOLD_COOKIE } from './ledgers';

/** Remembers the household to show. Only a preference: reading its ledger is still checked. */
export async function selectHousehold(householdId: string): Promise<void> {
  (await cookies()).set(HOUSEHOLD_COOKIE, householdId, {
    path: '/',
    maxAge: 60 * 60 * 24 * 365,
    sameSite: 'lax',
  });
}
