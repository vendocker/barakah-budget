import type {
  CategoryKind,
  CreateTransactionRequest,
  Transaction,
  TransactionListQuery,
  TransactionPage,
  UpdateTransactionRequest,
} from '@barakah/shared';
import { Inject, Injectable, NotFoundException } from '@nestjs/common';
import { fromDateOnly, toDateOnly } from '../common/dates.js';
import { fieldError } from '../common/field-error.js';
import { toMinorNumber } from '../common/money.js';
import type { Prisma } from '../generated/prisma/client.js';
import { PrismaService } from '../prisma/prisma.service.js';

const FIELDS = {
  id: true,
  accountId: true,
  categoryId: true,
  kind: true,
  amountMinor: true,
  occurredOn: true,
  note: true,
  createdAt: true,
} as const;
type Row = Prisma.TransactionGetPayload<{ select: typeof FIELDS }>;

/** Newest first; ties broken so pagination is stable. */
const ORDER: Prisma.TransactionOrderByWithRelationInput[] = [
  { occurredOn: 'desc' },
  { createdAt: 'desc' },
  { id: 'desc' },
];

interface Refs {
  accountId: string;
  categoryId: string | null;
  kind: CategoryKind;
}

@Injectable()
export class TransactionsService {
  constructor(@Inject(PrismaService) private readonly prisma: PrismaService) {}

  async list(ledgerId: string, q: TransactionListQuery): Promise<TransactionPage> {
    if (q.cursor) {
      const known = await this.prisma.transaction.findFirst({
        where: { id: q.cursor, ledgerId },
        select: { id: true },
      });
      if (!known) throw fieldError('cursor', 'Unknown cursor');
    }
    const rows = await this.prisma.transaction.findMany({
      where: {
        ledgerId,
        accountId: q.accountId,
        categoryId: q.categoryId,
        occurredOn: {
          gte: q.from ? fromDateOnly(q.from) : undefined,
          lte: q.to ? fromDateOnly(q.to) : undefined,
        },
      },
      orderBy: ORDER,
      take: q.limit + 1,
      ...(q.cursor ? { cursor: { id: q.cursor }, skip: 1 } : {}),
      select: FIELDS,
    });
    const hasMore = rows.length > q.limit;
    const items = rows.slice(0, q.limit).map(toDto);
    return { items, nextCursor: hasMore ? (items.at(-1)?.id ?? null) : null };
  }

  async get(ledgerId: string, id: string): Promise<Transaction> {
    return toDto(await this.findOrThrow(ledgerId, id));
  }

  async create(
    ledgerId: string,
    userId: string,
    input: CreateTransactionRequest,
  ): Promise<Transaction> {
    await this.checkRefs(ledgerId, input, { accountChanged: true, categoryChanged: true });
    const row = await this.prisma.transaction.create({
      data: {
        ledgerId,
        accountId: input.accountId,
        categoryId: input.categoryId,
        kind: input.kind,
        amountMinor: BigInt(input.amountMinor),
        occurredOn: fromDateOnly(input.occurredOn),
        note: input.note,
        createdById: userId,
      },
      select: FIELDS,
    });
    return toDto(row);
  }

  async update(
    ledgerId: string,
    id: string,
    input: UpdateTransactionRequest,
  ): Promise<Transaction> {
    const existing = await this.findOrThrow(ledgerId, id);
    const merged: Refs = {
      accountId: input.accountId ?? existing.accountId,
      categoryId: input.categoryId === undefined ? existing.categoryId : input.categoryId,
      kind: input.kind ?? existing.kind,
    };
    await this.checkRefs(ledgerId, merged, {
      accountChanged: merged.accountId !== existing.accountId,
      categoryChanged: merged.categoryId !== existing.categoryId,
    });
    const row = await this.prisma.transaction.update({
      where: { id },
      data: {
        accountId: input.accountId,
        categoryId: input.categoryId,
        kind: input.kind,
        amountMinor: input.amountMinor === undefined ? undefined : BigInt(input.amountMinor),
        occurredOn: input.occurredOn === undefined ? undefined : fromDateOnly(input.occurredOn),
        note: input.note,
      },
      select: FIELDS,
    });
    return toDto(row);
  }

  async remove(ledgerId: string, id: string): Promise<void> {
    const { count } = await this.prisma.transaction.deleteMany({ where: { id, ledgerId } });
    if (count === 0) throw new NotFoundException('Transaction not found');
  }

  private async findOrThrow(ledgerId: string, id: string): Promise<Row> {
    const row = await this.prisma.transaction.findFirst({
      where: { id, ledgerId },
      select: FIELDS,
    });
    if (!row) throw new NotFoundException('Transaction not found');
    return row;
  }

  /**
   * Account and category must be in this ledger; a category's kind must match the transaction's.
   * Archived ones can't be newly chosen, but existing transactions keep them.
   */
  private async checkRefs(
    ledgerId: string,
    refs: Refs,
    changed: { accountChanged: boolean; categoryChanged: boolean },
  ): Promise<void> {
    const account = await this.prisma.account.findFirst({
      where: { id: refs.accountId, ledgerId },
      select: { archivedAt: true },
    });
    if (!account) throw fieldError('accountId', 'Unknown account');
    if (changed.accountChanged && account.archivedAt)
      throw fieldError('accountId', 'Account is archived');

    if (refs.categoryId === null) return;
    const category = await this.prisma.category.findFirst({
      where: { id: refs.categoryId, ledgerId },
      select: { kind: true, archivedAt: true },
    });
    if (!category) throw fieldError('categoryId', 'Unknown category');
    if (changed.categoryChanged && category.archivedAt) {
      throw fieldError('categoryId', 'Category is archived');
    }
    if (category.kind !== refs.kind) {
      throw fieldError(
        'categoryId',
        `Category is for ${category.kind.toLowerCase()}, not ${refs.kind.toLowerCase()}`,
      );
    }
  }
}

function toDto(row: Row): Transaction {
  return {
    id: row.id,
    accountId: row.accountId,
    categoryId: row.categoryId,
    kind: row.kind,
    amountMinor: toMinorNumber(row.amountMinor),
    occurredOn: toDateOnly(row.occurredOn),
    note: row.note,
    createdAt: row.createdAt.toISOString(),
  };
}
