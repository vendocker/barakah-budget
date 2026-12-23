import type { Prisma } from '../generated/prisma/client.js';

/** Creates a user's personal ledger, inside the caller's transaction so sign-up is all-or-nothing. */
export function createPersonalLedger(
  tx: Prisma.TransactionClient,
  userId: string,
): Promise<{ id: string }> {
  return tx.ledger.create({ data: { kind: 'PERSONAL', ownerId: userId }, select: { id: true } });
}
