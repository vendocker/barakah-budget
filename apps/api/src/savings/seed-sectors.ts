import { SEEDED_SECTOR_NAMES } from '@barakah/shared';
import type { Prisma } from '../generated/prisma/client.js';

/** The percents are a suggestion, not a ruling. The migration `savings_sectors` has them too. */
const DEFAULT_SECTORS = [
  { name: SEEDED_SECTOR_NAMES.emergency, kind: 'EMERGENCY', splitPercent: 40, sort: 1 },
  { name: SEEDED_SECTOR_NAMES.sadaqah, kind: 'SADAQAH', splitPercent: 10, sort: 2 },
  { name: SEEDED_SECTOR_NAMES.investment, kind: 'INVESTMENT', splitPercent: 30, sort: 3 },
  { name: SEEDED_SECTOR_NAMES.goal, kind: 'GOAL', splitPercent: 20, sort: 4 },
  { name: SEEDED_SECTOR_NAMES.unallocated, kind: 'UNALLOCATED', sort: 5 },
] as const;

/**
 * Gives a ledger its default sectors, unless it has them. Needs a transaction: two at once wait for
 * each other on the ledger's row.
 */
export async function seedSectors(tx: Prisma.TransactionClient, ledgerId: string): Promise<void> {
  await tx.$queryRaw`SELECT id FROM ledger WHERE id = ${ledgerId}::uuid FOR UPDATE`;
  if (await tx.savingsSector.count({ where: { ledgerId, kind: 'UNALLOCATED' } })) return;
  await tx.savingsSector.createMany({ data: DEFAULT_SECTORS.map((s) => ({ ledgerId, ...s })) });
}
