import { checkDate, idTaken, lockEntry } from './entry.js';
import {
  normalizeItemKey,
  type CreateExpenseRequest,
  type Expense,
  type PaymentMethod,
  type Tier,
} from '@barakah/shared';
import { Inject, Injectable, NotFoundException } from '@nestjs/common';
import { fromDateOnly, toDateOnly } from '../common/dates.js';
import { toMinorNumber } from '../common/money.js';
import type {
  Expense as ExpenseRow,
  PaymentMethod as PaymentMethodRow,
  Tier as TierRow,
} from '../generated/prisma/client.js';
import type { RequestLedger } from '../ledgers/ledger-request.js';
import { MonthsService } from '../months/months.service.js';
import { PrismaService } from '../prisma/prisma.service.js';

const TO_ROW = {
  cash: 'CASH',
  bkash: 'BKASH',
  nagad: 'NAGAD',
  bank: 'BANK',
  card: 'CARD',
} as const satisfies Record<PaymentMethod, PaymentMethodRow>;
const FROM_ROW = {
  CASH: 'cash',
  BKASH: 'bkash',
  NAGAD: 'nagad',
  BANK: 'bank',
  CARD: 'card',
} as const satisfies Record<PaymentMethodRow, PaymentMethod>;
const TIER_TO_ROW = {
  necessity: 'NECESSITY',
  need: 'NEED',
  want: 'WANT',
} as const satisfies Record<Tier, TierRow>;
const TIER_FROM_ROW = {
  NECESSITY: 'necessity',
  NEED: 'need',
  WANT: 'want',
} as const satisfies Record<TierRow, Tier>;

const notFound = () =>
  new NotFoundException({ message: 'Plan item not found', code: 'plan_item_not_found' });

function toExpense(row: ExpenseRow): Expense {
  return {
    id: row.id,
    spentOn: toDateOnly(row.spentOn),
    name: row.name,
    itemKey: row.itemKey,
    amountMinor: toMinorNumber(row.amountMinor),
    paymentMethod: FROM_ROW[row.paymentMethod],
    planItemId: row.planItemId,
    tier: TIER_FROM_ROW[row.tier],
    createdBy: row.createdById,
    createdAt: row.createdAt.toISOString(),
  };
}

@Injectable()
export class ExpensesService {
  constructor(
    @Inject(PrismaService) private readonly prisma: PrismaService,
    @Inject(MonthsService) private readonly months: MonthsService,
  ) {}

  async list(ledgerId: string, month: string): Promise<Expense[]> {
    const start = fromDateOnly(month);
    const end = new Date(Date.UTC(start.getUTCFullYear(), start.getUTCMonth() + 1, 1));
    const rows = await this.prisma.expense.findMany({
      where: { ledgerId, spentOn: { gte: start, lt: end } },
      orderBy: [{ spentOn: 'desc' }, { createdAt: 'desc' }, { id: 'desc' }],
    });
    return rows.map(toExpense);
  }

  async add(
    ledger: RequestLedger,
    userId: string,
    body: CreateExpenseRequest,
    timezone: string,
  ): Promise<Expense> {
    const name = body.name.trim();
    return this.prisma.$transaction(async (tx) => {
      await lockEntry(tx, body.id);
      const prior = await tx.expense.findUnique({ where: { id: body.id } });
      if (prior) {
        if (
          prior.createdById !== userId ||
          prior.ledgerId !== ledger.id ||
          toDateOnly(prior.spentOn) !== body.spentOn ||
          prior.name !== name ||
          prior.amountMinor !== BigInt(body.amountMinor) ||
          prior.paymentMethod !== TO_ROW[body.paymentMethod] ||
          prior.originalPlanItemId !== body.planItemId ||
          (!body.planItemId && prior.tier !== TIER_TO_ROW[body.tier])
        )
          idTaken();
        return toExpense(prior);
      }
      const month = await checkDate(tx, timezone, body.spentOn, ledger.id);
      let tier = TIER_TO_ROW[body.tier];
      if (body.planItemId) {
        const item = await tx.planItem.findFirst({
          where: { id: body.planItemId, ledgerId: ledger.id, month: fromDateOnly(month) },
          select: { tier: true },
        });
        if (!item) throw notFound();
        tier = item.tier;
      }
      await this.months.ensureInTransaction(tx, ledger, month);
      try {
        return toExpense(
          await tx.expense.create({
            data: {
              id: body.id,
              originalPlanItemId: body.planItemId,
              ledgerId: ledger.id,
              spentOn: fromDateOnly(body.spentOn),
              name,
              itemKey: normalizeItemKey(name),
              amountMinor: BigInt(body.amountMinor),
              paymentMethod: TO_ROW[body.paymentMethod],
              planItemId: body.planItemId,
              tier,
              createdById: userId,
            },
          }),
        );
      } catch (error) {
        if ((error as { code?: string }).code === 'P2003') throw notFound();
        throw error;
      }
    });
  }
}
