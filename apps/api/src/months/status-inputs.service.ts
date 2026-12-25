import { lineTotal, type StatusInput } from '@barakah/shared';
import { Inject, Injectable } from '@nestjs/common';
import { fromDateOnly } from '../common/dates.js';
import { toMinorNumber } from '../common/money.js';
import { PrismaService } from '../prisma/prisma.service.js';

/** Collects what the status of a ledger month is computed from. */
@Injectable()
export class StatusInputsService {
  constructor(@Inject(PrismaService) private readonly prisma: PrismaService) {}

  async load(ledgerId: string, month: string): Promise<StatusInput> {
    const where = { ledgerId, month: fromDateOnly(month) };
    const start = fromDateOnly(month);
    const end = new Date(Date.UTC(start.getUTCFullYear(), start.getUTCMonth() + 1, 1));
    const [row, lines, items, expenses, transfersIn, transfersOut] = await Promise.all([
      this.prisma.month.findUnique({
        where: { ledgerId_month: where },
        select: { savingGoalMinor: true },
      }),
      this.prisma.incomeLine.findMany({ where, select: { amountMinor: true } }),
      this.prisma.planItem.findMany({ where, select: { quantity: true, unitPriceMinor: true } }),
      this.prisma.expense.findMany({
        where: { ledgerId, spentOn: { gte: start, lt: end } },
        select: { amountMinor: true },
      }),
      this.prisma.transfer.findMany({
        where: { toLedgerId: ledgerId, transferredOn: { gte: start, lt: end } },
        select: { amountMinor: true },
      }),
      this.prisma.transfer.findMany({
        where: { fromLedgerId: ledgerId, transferredOn: { gte: start, lt: end } },
        select: { amountMinor: true },
      }),
    ]);
    return {
      incomeLines: lines.map((l) => toMinorNumber(l.amountMinor)),
      transfersIn: transfersIn.map((t) => toMinorNumber(t.amountMinor)),
      transfersOut: transfersOut.map((t) => toMinorNumber(t.amountMinor)),
      plannedTotals: items.map((i) =>
        lineTotal(i.quantity.toFixed(), toMinorNumber(i.unitPriceMinor)),
      ),
      expenses: expenses.map((e) => toMinorNumber(e.amountMinor)),
      savingGoal: toMinorNumber(row?.savingGoalMinor ?? 0n),
    };
  }
}
