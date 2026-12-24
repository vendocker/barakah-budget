import type { StatusInput } from '@barakah/shared';
import { Inject, Injectable } from '@nestjs/common';
import { fromDateOnly } from '../common/dates.js';
import { toMinorNumber } from '../common/money.js';
import { PrismaService } from '../prisma/prisma.service.js';

/** Collects what the status of a ledger month is computed from. */
@Injectable()
export class StatusInputsService {
  constructor(@Inject(PrismaService) private readonly prisma: PrismaService) {}

  /** `plannedTotals` come with plan 06; `expenses` and the transfers with plan 07. */
  async load(ledgerId: string, month: string): Promise<StatusInput> {
    const where = { ledgerId, month: fromDateOnly(month) };
    const [row, lines] = await Promise.all([
      this.prisma.month.findUnique({
        where: { ledgerId_month: where },
        select: { savingGoalMinor: true },
      }),
      this.prisma.incomeLine.findMany({ where, select: { amountMinor: true } }),
    ]);
    return {
      incomeLines: lines.map((l) => toMinorNumber(l.amountMinor)),
      transfersIn: [],
      transfersOut: [],
      plannedTotals: [],
      expenses: [],
      savingGoal: toMinorNumber(row?.savingGoalMinor ?? 0n),
    };
  }
}
