import { entryBounds, monthKey } from '@barakah/shared';
import { BadRequestException, ConflictException } from '@nestjs/common';
import type { Prisma } from '../generated/prisma/client.js';
import { toDateOnly } from '../common/dates.js';

// Serialize only concurrent attempts at the same entry. The lock ends with the transaction.
export async function lockEntry(tx: Prisma.TransactionClient, id: string) {
  await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtextextended(${id.toLowerCase()}::text, 7))`;
}

export function idTaken(): never {
  throw new ConflictException({ code: 'id_taken', message: 'Entry id already used' });
}

export async function checkDate(
  tx: Prisma.TransactionClient,
  timezone: string,
  date: string,
  ...ledgerIds: string[]
) {
  const first = await Promise.all(
    ledgerIds.map(async (ledgerId) => {
      const row = await tx.month.findFirst({
        where: { ledgerId },
        orderBy: { month: 'asc' },
        select: { month: true },
      });
      return row && toDateOnly(row.month);
    }),
  );
  const { min, max } = entryBounds(monthKey(new Date(), timezone), ...first);
  if (date < min || date > max)
    throw new BadRequestException({
      code: 'date_out_of_range',
      message: 'Date outside accessible months',
    });
  return date.slice(0, 7) + '-01';
}
