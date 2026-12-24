import type { Prisma } from '../generated/prisma/client.js';
import { seedSectors } from '../savings/seed-sectors.js';

/** Creates a user's personal ledger, inside the caller's transaction so sign-up is all-or-nothing. */
export async function createPersonalLedger(
  tx: Prisma.TransactionClient,
  userId: string,
): Promise<{ id: string }> {
  const ledger = await tx.ledger.create({
    data: { kind: 'PERSONAL', ownerId: userId },
    select: { id: true },
  });
  await seedSectors(tx, ledger.id);
  return ledger;
}
