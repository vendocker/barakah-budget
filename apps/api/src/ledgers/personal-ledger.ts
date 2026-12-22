import type { Prisma } from '../generated/prisma/client.js';

export const PERSONAL_LEDGER_NAME = 'Personal';
export const DEFAULT_CURRENCY = 'BDT';

/**
 * Creates a user's personal ledger (they own it) with the starter categories copied in.
 * Runs inside the caller's transaction so registration is all-or-nothing.
 */
export async function createPersonalLedger(
  tx: Prisma.TransactionClient,
  userId: string,
): Promise<string> {
  const defaults = await tx.defaultCategory.findMany({ orderBy: { sortOrder: 'asc' } });
  const ledger = await tx.ledger.create({
    data: {
      name: PERSONAL_LEDGER_NAME,
      currencyCode: DEFAULT_CURRENCY,
      members: { create: { userId, role: 'OWNER' } },
      categories: {
        create: defaults.map((d) => ({ name: d.name, kind: d.kind, sortOrder: d.sortOrder })),
      },
    },
    select: { id: true },
  });
  return ledger.id;
}
