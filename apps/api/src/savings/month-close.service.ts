import { type AuthUser, type CloseEntry, MonthKeySchema } from '@barakah/shared';
import { HttpException, Inject, Injectable } from '@nestjs/common';
import { Clock } from '../common/clock.js';
import { fromDateOnly, toDateOnly } from '../common/dates.js';
import type { RequestLedger } from '../ledgers/ledger-request.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { monthHasEnded } from './month-has-ended.js';
import { lockSectors } from './sectors.service.js';

/** Why a month was not closed: status and message per `code`. */
const ERRORS = {
  month_not_first: [400, 'The month must be its first day, YYYY-MM-01'],
  month_not_ended: [400, 'This month has not ended yet'],
  month_already_closed: [409, 'This month is already closed'],
  allocation_not_positive: [400, 'Each allocation must be more than zero'],
  sector_not_in_ledger: [403, 'This sector is not of this ledger'],
} as const;

function closeError(code: keyof typeof ERRORS): HttpException {
  const [status, message] = ERRORS[code];
  return new HttpException({ statusCode: status, message, code }, status);
}

/** The end of a month: what was saved goes into the sectors (dev-taki's `close_month`). */
@Injectable()
export class MonthCloseService {
  constructor(
    @Inject(PrismaService) private readonly prisma: PrismaService,
    @Inject(Clock) private readonly clock: Clock,
  ) {}

  /** The closed months, oldest first. */
  async list(ledgerId: string): Promise<string[]> {
    const rows = await this.prisma.monthClose.findMany({
      where: { ledgerId },
      orderBy: { month: 'asc' },
      select: { month: true },
    });
    return rows.map((row) => toDateOnly(row.month));
  }

  /**
   * Records the close and all of its entries, or nothing. It cannot be undone, so the month must
   * have ended on the clock of the person who closes it. What they confirmed is not compared with
   * what was saved: that may have changed since, also after the close.
   */
  async close(
    { id: ledgerId }: RequestLedger,
    user: Pick<AuthUser, 'id' | 'timezone'>,
    month: string,
    entries: CloseEntry[],
  ): Promise<void> {
    if (!MonthKeySchema.safeParse(month).success) throw closeError('month_not_first');
    if (!monthHasEnded(month, user.timezone, this.clock.now())) throw closeError('month_not_ended');
    await this.prisma.$transaction(async (tx) => {
      // Two partners at once: the second insert waits for the first and then adds no row.
      const created = await tx.$executeRaw`
        INSERT INTO month_close (ledger_id, month, closed_by)
        VALUES (${ledgerId}::uuid, ${month}::date, ${user.id}::uuid)
        ON CONFLICT DO NOTHING`;
      if (created === 0) throw closeError('month_already_closed');
      if (entries.some((e) => e.amountMinor <= 0)) throw closeError('allocation_not_positive');
      const ids = entries.map((e) => e.sectorId);
      if (!(await lockSectors(tx, ledgerId, ids))) throw closeError('sector_not_in_ledger');
      await tx.sectorEntry.createMany({
        data: entries.map(({ sectorId, amountMinor, note }) => ({
          sectorId,
          amountMinor,
          month: fromDateOnly(month),
          note: note || null,
          createdById: user.id,
        })),
      });
    });
  }
}
