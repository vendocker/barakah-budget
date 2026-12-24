import {
  AnswersSchema,
  type CreatePlanItemRequest,
  lineTotal,
  MAX_AMOUNT_MINOR,
  normalizeItemKey,
  type PlanItem,
  type SaveVerdictRequest,
  type Tier,
  type UpdatePlanItemRequest,
  type Verdict,
} from '@barakah/shared';
import { BadRequestException, Inject, Injectable, NotFoundException } from '@nestjs/common';
import { fromDateOnly, toDateOnly } from '../common/dates.js';
import { toMinorNumber } from '../common/money.js';
import type {
  PlanItem as PlanItemRow,
  Tier as TierRow,
  Verdict as VerdictRow,
} from '../generated/prisma/client.js';
import type { RequestLedger } from '../ledgers/ledger-request.js';
import { MonthsService } from '../months/months.service.js';
import { PrismaService } from '../prisma/prisma.service.js';

const TO_ROW = { necessity: 'NECESSITY', need: 'NEED', want: 'WANT' } as const satisfies Record<
  Tier,
  TierRow
>;
const FROM_ROW = { NECESSITY: 'necessity', NEED: 'need', WANT: 'want' } as const satisfies Record<
  TierRow,
  Tier
>;

const toPlanItem = (row: PlanItemRow): PlanItem => ({
  id: row.id,
  month: toDateOnly(row.month),
  name: row.name,
  itemKey: row.itemKey,
  quantity: row.quantity.toFixed(),
  unitPriceMinor: toMinorNumber(row.unitPriceMinor),
  tier: FROM_ROW[row.tier],
  excess: row.excess,
  createdBy: row.createdById,
  createdAt: row.createdAt.toISOString(),
});

const toVerdict = (row: VerdictRow): Verdict => ({
  itemKey: row.itemKey,
  tier: FROM_ROW[row.tier],
  answers: AnswersSchema.parse(row.answers),
  overrideReason: row.overrideReason,
});

export const itemNotFound = () =>
  new NotFoundException({ message: 'Plan item not found', code: 'plan_item_not_found' });

/** One absurd item would push the figures of the whole month past what a number can hold. */
function assertTotal(quantity: string, unitPriceMinor: number): void {
  if (lineTotal(quantity, unitPriceMinor) > MAX_AMOUNT_MINOR) {
    throw new BadRequestException({
      message: 'The total of this item is too large',
      code: 'plan_total_too_large',
    });
  }
}

@Injectable()
export class PlanService {
  constructor(
    @Inject(PrismaService) private readonly prisma: PrismaService,
    @Inject(MonthsService) private readonly months: MonthsService,
  ) {}

  async verdict(ledgerId: string, itemKey: string): Promise<Verdict> {
    const row = await this.prisma.verdict.findUnique({
      where: { ledgerId_itemKey: { ledgerId, itemKey } },
    });
    if (!row) throw new NotFoundException({ message: 'No verdict yet', code: 'verdict_not_found' });
    return toVerdict(row);
  }

  async saveVerdict(
    ledgerId: string,
    itemKey: string,
    { tier, answers, overrideReason }: SaveVerdictRequest,
  ): Promise<Verdict> {
    const data = { tier: TO_ROW[tier], answers, overrideReason: overrideReason ?? null };
    return toVerdict(
      await this.prisma.verdict.upsert({
        where: { ledgerId_itemKey: { ledgerId, itemKey } },
        create: { ledgerId, itemKey, ...data },
        update: data,
      }),
    );
  }

  async items(ledgerId: string, month: string): Promise<PlanItem[]> {
    const rows = await this.prisma.planItem.findMany({
      where: { ledgerId, month: fromDateOnly(month) },
      orderBy: [{ name: 'asc' }, { id: 'asc' }],
    });
    return rows.map(toPlanItem);
  }

  async add(
    ledger: RequestLedger,
    userId: string,
    { month, name, quantity, unitPriceMinor, tier, excess }: CreatePlanItemRequest,
  ): Promise<PlanItem> {
    assertTotal(quantity, unitPriceMinor);
    await this.months.ensure(ledger, month);
    return toPlanItem(
      await this.prisma.planItem.create({
        data: {
          ledgerId: ledger.id,
          month: fromDateOnly(month),
          name,
          itemKey: normalizeItemKey(name),
          quantity,
          unitPriceMinor,
          tier: TO_ROW[tier],
          excess,
          createdById: userId,
        },
      }),
    );
  }

  async update(
    ledgerId: string,
    id: string,
    { quantity, unitPriceMinor }: UpdatePlanItemRequest,
  ): Promise<PlanItem> {
    return this.prisma.$transaction(async (tx) => {
      const [row] = await tx.planItem.updateManyAndReturn({
        where: { id, ledgerId },
        data: { quantity, unitPriceMinor },
      });
      if (!row) throw itemNotFound();
      const item = toPlanItem(row);
      // After the update, which holds the row: another change cannot slip in between.
      assertTotal(item.quantity, item.unitPriceMinor);
      return item;
    });
  }

  async remove(ledgerId: string, id: string): Promise<void> {
    const { count } = await this.prisma.planItem.deleteMany({ where: { id, ledgerId } });
    if (count === 0) throw itemNotFound();
  }
}
