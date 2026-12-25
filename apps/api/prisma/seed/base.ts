import type { PrismaClient } from '../../src/generated/prisma/client.js';
import { seedSectors } from '../../src/savings/seed-sectors.js';

/**
 * Data every environment needs. Deploys and the e2e setup call this after every migration, so it
 * must be safe to run repeatedly.
 */
export async function seedBase(prisma: PrismaClient): Promise<void> {
  // The version before the savings sectors made ledgers without them, also after the migration: it
  // serves until the new one starts, and again after a rollback.
  const ledgers = await prisma.ledger.findMany({
    where: { sectors: { none: {} } },
    select: { id: true },
  });
  for (const { id } of ledgers) await prisma.$transaction((tx) => seedSectors(tx, id));
}
