import {
  computeStatus,
  type CreateIncomeLineRequest,
  type IncomeLine,
  type MonthView,
  suggestSavingGoal,
  type UpdateIncomeLineRequest,
} from '@barakah/shared';
import { Inject, Injectable, NotFoundException } from '@nestjs/common';
import { fromDateOnly, toDateOnly } from '../common/dates.js';
import { toMinorNumber } from '../common/money.js';
import type {
  IncomeKind,
  IncomeLine as IncomeLineRow,
  Prisma,
} from '../generated/prisma/client.js';
import type { RequestLedger } from '../ledgers/ledger-request.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { StatusInputsService } from './status-inputs.service.js';

const KIND = { exact: 'EXACT', average: 'AVERAGE' } as const satisfies Record<string, IncomeKind>;

const toIncomeLine = ({ id, label, amountMinor, kind }: IncomeLineRow): IncomeLine => ({
  id,
  label,
  amountMinor: toMinorNumber(amountMinor),
  kind: kind === 'EXACT' ? 'exact' : 'average',
});

export const lineNotFound = () =>
  new NotFoundException({ message: 'Income line not found', code: 'income_line_not_found' });

@Injectable()
export class MonthsService {
  constructor(
    @Inject(PrismaService) private readonly prisma: PrismaService,
    @Inject(StatusInputsService) private readonly inputs: StatusInputsService,
  ) {}

  /**
   * Opens a month (dev-taki's `ensure_month`): the first time, it starts with the goal and the
   * income lines of the latest month before it that was opened. Does nothing for a viewer.
   */
  async ensure(ledger: RequestLedger, month: string): Promise<void> {
    if (!ledger.canWrite) return;
    await this.prisma.$transaction((tx) => this.ensureInTransaction(tx, ledger, month));
  }

  /** Opens a month using an existing transaction, so transfers and their month rows are atomic. */
  async ensureInTransaction(
    tx: Prisma.TransactionClient,
    ledger: RequestLedger,
    month: string,
  ): Promise<void> {
    if (!ledger.canWrite) return;
    const key = { ledgerId: ledger.id, month: fromDateOnly(month) };
    if (await tx.month.findUnique({ where: { ledgerId_month: key } })) return;
    const previous = await tx.month.findFirst({
      where: { ledgerId: ledger.id, month: { lt: key.month } },
      orderBy: { month: 'desc' },
    });
    // Two tabs may open it at once: the second insert waits for the first and then adds no row.
    const created = await tx.$executeRaw`
        INSERT INTO "month" ("ledger_id", "month", "saving_goal_minor")
        VALUES (${ledger.id}::uuid, ${month}::date, ${previous?.savingGoalMinor ?? 0n})
        ON CONFLICT DO NOTHING`;
    if (created === 0 || !previous) return;
    const lines = await tx.incomeLine.findMany({
      where: { ledgerId: ledger.id, month: previous.month },
    });
    await tx.incomeLine.createMany({
      data: lines.map(({ label, amountMinor, kind }) => ({ ...key, label, amountMinor, kind })),
    });
  }

  async list(ledgerId: string): Promise<string[]> {
    const rows = await this.prisma.month.findMany({
      where: { ledgerId },
      orderBy: { month: 'asc' },
      select: { month: true },
    });
    return rows.map((row) => toDateOnly(row.month));
  }

  /** The month as the caller sees it, opening it first if they may. */
  async view(ledger: RequestLedger, month: string): Promise<MonthView> {
    await this.ensure(ledger, month);
    const [input, lines, pastSaved, first] = await Promise.all([
      this.inputs.load(ledger.id, month),
      this.prisma.incomeLine.findMany({
        where: { ledgerId: ledger.id, month: fromDateOnly(month) },
        orderBy: [{ label: 'asc' }, { id: 'asc' }],
      }),
      this.pastSaved(ledger.id, month),
      this.prisma.month.findFirst({
        where: { ledgerId: ledger.id },
        orderBy: { month: 'asc' },
        select: { month: true },
      }),
    ]);
    return {
      month,
      savingGoalMinor: input.savingGoal,
      incomeLines: lines.map(toIncomeLine),
      status: computeStatus(input),
      suggestedSavingGoalMinor: suggestSavingGoal(pastSaved),
      earliestMonth: first && toDateOnly(first.month),
    };
  }

  async setSavingGoal(
    ledger: RequestLedger,
    month: string,
    savingGoalMinor: number,
  ): Promise<MonthView> {
    await this.ensure(ledger, month);
    await this.prisma.month.update({
      where: { ledgerId_month: { ledgerId: ledger.id, month: fromDateOnly(month) } },
      data: { savingGoalMinor },
    });
    return this.view(ledger, month);
  }

  async addIncomeLine(
    ledger: RequestLedger,
    { month, label, amountMinor, kind }: CreateIncomeLineRequest,
  ): Promise<IncomeLine> {
    await this.ensure(ledger, month);
    return toIncomeLine(
      await this.prisma.incomeLine.create({
        data: {
          ledgerId: ledger.id,
          month: fromDateOnly(month),
          label,
          amountMinor,
          kind: KIND[kind],
        },
      }),
    );
  }

  async updateIncomeLine(
    ledgerId: string,
    id: string,
    { kind, ...changes }: UpdateIncomeLineRequest,
  ): Promise<IncomeLine> {
    const [row] = await this.prisma.incomeLine.updateManyAndReturn({
      where: { id, ledgerId },
      data: { ...changes, ...(kind && { kind: KIND[kind] }) },
    });
    if (!row) throw lineNotFound();
    return toIncomeLine(row);
  }

  async deleteIncomeLine(ledgerId: string, id: string): Promise<void> {
    const { count } = await this.prisma.incomeLine.deleteMany({ where: { id, ledgerId } });
    if (count === 0) throw lineNotFound();
  }

  /** What each of the (up to three) latest opened months before this one saved, oldest first. */
  private async pastSaved(ledgerId: string, month: string): Promise<number[]> {
    const months = await this.prisma.month.findMany({
      where: { ledgerId, month: { lt: fromDateOnly(month) } },
      orderBy: { month: 'desc' },
      take: 3,
      select: { month: true },
    });
    const inputs = await Promise.all(
      months.reverse().map((m) => this.inputs.load(ledgerId, toDateOnly(m.month))),
    );
    return inputs.map((input) => computeStatus(input).saved);
  }
}
