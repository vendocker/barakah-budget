import { LedgerKindSchema, type LedgerSummary } from '@barakah/shared';
import { notFound, redirect } from 'next/navigation';
import { getLedgers, getSelectedHousehold } from './ledger-data';
import { pickHousehold } from './ledgers';

/** The ledger that `/ledger/<kind>` shows. */
export async function openLedger(kind: string): Promise<LedgerSummary> {
  const parsed = LedgerKindSchema.safeParse(kind);
  if (!parsed.success) notFound();
  const [ledgers, selected] = await Promise.all([getLedgers(), getSelectedHousehold()]);
  const ledger =
    parsed.data === 'household'
      ? pickHousehold(ledgers, selected)
      : ledgers.find((l) => l.kind === 'personal');
  if (ledger) return ledger;
  // Everyone has a personal ledger; a household is optional.
  if (parsed.data === 'household') redirect('/');
  throw new Error('No personal ledger found for this account');
}
