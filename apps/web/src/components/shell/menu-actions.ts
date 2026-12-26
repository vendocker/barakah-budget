import { AuthUserSchema, type LedgerSummary } from '@barakah/shared';
import type { Locale } from '@barakah/ui/i18n/config';
import { browserApi } from '../../lib/browser-api';
import { clearPageCaches } from '../../lib/clear-page-caches';
import { unsubscribePush } from '../../lib/push';
import { selectHousehold } from '../../lib/select-household';

/** Remembers the ledger's household and returns the page to open; null if that failed. */
export async function ledgerTarget(ledger: LedgerSummary, search: string): Promise<string | null> {
  try {
    if (ledger.household) await selectHousehold(ledger.household.id);
  } catch {
    return null;
  }
  return `/ledger/${ledger.kind}/plan${search}`;
}

/** Saves the language on the profile; false if it could not be saved. */
export async function saveLocale(locale: Locale): Promise<boolean> {
  return (await browserApi('/me', AuthUserSchema, { method: 'PATCH', body: { locale } })).ok;
}

/** Ends the session; false if the API could not be reached. */
export async function signOut(): Promise<boolean> {
  // While the session still allows it: whoever uses this browser next must not get the reminders.
  await unsubscribePush().catch(() => undefined);
  const logout = await browserApi('/auth/logout', null, { method: 'POST' });
  if (!logout.ok) return false;
  return clearPageCaches();
}
