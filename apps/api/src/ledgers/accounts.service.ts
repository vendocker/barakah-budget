import type { Account, CreateAccountRequest, UpdateAccountRequest } from '@barakah/shared';
import { ConflictException, Inject, Injectable, NotFoundException } from '@nestjs/common';
import { toMinorNumber } from '../common/money.js';
import { isUniqueViolation } from '../common/prisma-errors.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { balancesByAccount } from './balances.js';

const FIELDS = {
  id: true,
  name: true,
  type: true,
  openingBalanceMinor: true,
  archivedAt: true,
} as const;

interface AccountRow {
  id: string;
  name: string;
  type: Account['type'];
  openingBalanceMinor: bigint;
  archivedAt: Date | null;
}

@Injectable()
export class AccountsService {
  constructor(@Inject(PrismaService) private readonly prisma: PrismaService) {}

  async list(ledgerId: string): Promise<Account[]> {
    const rows = await this.prisma.account.findMany({
      where: { ledgerId },
      orderBy: [{ archivedAt: { sort: 'asc', nulls: 'first' } }, { createdAt: 'asc' }],
      select: FIELDS,
    });
    return this.withBalances(ledgerId, rows);
  }

  async create(ledgerId: string, input: CreateAccountRequest): Promise<Account> {
    const row = await this.unique(() =>
      this.prisma.account.create({
        data: {
          ledgerId,
          name: input.name,
          type: input.type,
          openingBalanceMinor: BigInt(input.openingBalanceMinor),
        },
        select: FIELDS,
      }),
    );
    return toDto(row, row.openingBalanceMinor);
  }

  async update(ledgerId: string, id: string, input: UpdateAccountRequest): Promise<Account> {
    await this.findOrThrow(ledgerId, id);
    const row = await this.unique(() =>
      this.prisma.account.update({
        where: { id },
        data: {
          name: input.name,
          type: input.type,
          openingBalanceMinor:
            input.openingBalanceMinor === undefined ? undefined : BigInt(input.openingBalanceMinor),
          archivedAt: input.archived === undefined ? undefined : input.archived ? new Date() : null,
        },
        select: FIELDS,
      }),
    );
    const [withBalance] = await this.withBalances(ledgerId, [row]);
    return withBalance as Account;
  }

  private async findOrThrow(ledgerId: string, id: string): Promise<void> {
    const found = await this.prisma.account.findFirst({
      where: { id, ledgerId },
      select: { id: true },
    });
    if (!found) throw new NotFoundException('Account not found');
  }

  private async withBalances(ledgerId: string, rows: AccountRow[]): Promise<Account[]> {
    if (rows.length === 0) return [];
    const sums = await this.prisma.transaction.groupBy({
      by: ['accountId', 'kind'],
      where: { ledgerId, accountId: { in: rows.map((r) => r.id) } },
      _sum: { amountMinor: true },
    });
    const balance = balancesByAccount(sums);
    return rows.map((r) => toDto(r, balance(r.id, r.openingBalanceMinor)));
  }

  private async unique<T>(op: () => Promise<T>): Promise<T> {
    try {
      return await op();
    } catch (e) {
      if (isUniqueViolation(e))
        throw new ConflictException('An account with this name already exists');
      throw e;
    }
  }
}

function toDto(row: AccountRow, balance: bigint): Account {
  return {
    id: row.id,
    name: row.name,
    type: row.type,
    openingBalanceMinor: toMinorNumber(row.openingBalanceMinor),
    balanceMinor: toMinorNumber(balance),
    archived: row.archivedAt !== null,
  };
}
