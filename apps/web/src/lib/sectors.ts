import { AverageSpentSchema, type Sector, SectorSchema } from '@barakah/shared';
import { serverGet, serverRequest } from './server-api';

export interface SavingsPageData {
  /** In the order to show them. */
  sectors: Sector[];
  averageMinor: number | null;
}

/** Where the savings of a ledger are, and what it spends in a month. */
export async function getSavings(ledgerId: string, month: string): Promise<SavingsPageData> {
  const path = `/ledgers/${encodeURIComponent(ledgerId)}`;
  const [sectors, average] = await Promise.all([
    serverGet(`${path}/sectors`, SectorSchema.array()),
    serverRequest(`${path}/average-spent?month=${month}`, AverageSpentSchema),
  ]);
  // Without it only the emergency range is missing.
  return { sectors, averageMinor: average.ok ? average.data.averageMinor : null };
}
