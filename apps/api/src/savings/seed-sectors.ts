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

/** Gives a new ledger its default sectors, in the transaction that creates it. */
export async function seedSectors(tx: Prisma.TransactionClient, ledgerId: string): Promise<void> {
  await tx.savingsSector.createMany({ data: DEFAULT_SECTORS.map((s) => ({ ledgerId, ...s })) });
}
