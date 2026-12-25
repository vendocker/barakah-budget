import { AverageSpentSchema, type Sector, SectorSchema } from '@barakah/shared';
import { serverGet } from './server-api';

export interface SavingsPageData {
  /** In the order to show them. */
  sectors: Sector[];
  averageMinor: number | null;
}

/** Where the savings of a ledger are, and what it spends in a month. */
export async function getSavings(ledgerId: string, month: string): Promise<SavingsPageData> {
  const path = `/ledgers/${encodeURIComponent(ledgerId)}`;
  const [sectors, { averageMinor }] = await Promise.all([
    serverGet(`${path}/sectors`, SectorSchema.array()),
    serverGet(`${path}/average-spent?month=${month}`, AverageSpentSchema),
  ]);
  return { sectors, averageMinor };
}
