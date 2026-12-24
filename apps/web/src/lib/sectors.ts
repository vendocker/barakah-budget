import { type Sector, SectorSchema } from '@barakah/shared';
import { serverGet } from './server-api';

/** Where the savings of a ledger are, in the order to show them. */
export const getSectors = (ledgerId: string): Promise<Sector[]> =>
  serverGet(`/ledgers/${encodeURIComponent(ledgerId)}/sectors`, SectorSchema.array());
