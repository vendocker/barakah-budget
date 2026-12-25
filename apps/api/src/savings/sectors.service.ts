import {
  type AverageSpent,
  type CreateSectorRequest,
  type MoveRequest,
  type Sector,
  type SectorKind,
  type SectorSplitsRequest,
  SEEDED_SECTOR_NAMES,
  shiftMonth,
  type UpdateSectorRequest,
  type WithdrawRequest,
} from '@barakah/shared';
import { HttpException, Inject, Injectable } from '@nestjs/common';
import { fromDateOnly, toDateOnly } from '../common/dates.js';
import { toMinorNumber } from '../common/money.js';
import { idTaken, lockEntry } from '../expenses/entry.js';
import type {
  Prisma,
  SavingsSector as SectorRow,
  SectorKind as SectorKindRow,
} from '../generated/prisma/client.js';
import type { RequestLedger } from '../ledgers/ledger-request.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { seedSectors } from './seed-sectors.js';

type Tx = Prisma.TransactionClient;

const FROM_ROW = {
  EMERGENCY: 'emergency',
  SADAQAH: 'sadaqah',
  INVESTMENT: 'investment',
  GOAL: 'goal',
  FAMILY: 'family',
  CUSTOM: 'custom',
  UNALLOCATED: 'unallocated',
} as const satisfies Record<SectorKindRow, SectorKind>;

/** Why a change was refused: status and message per `code`. */
const ERRORS = {
  sector_not_found: [404, 'Savings sector not found'],
  family_exists: [409, 'This ledger already has a family sector'],
  sector_has_money: [409, 'Move or withdraw the money in this sector first'],
  sector_required: [400, 'The unallocated sector cannot be deleted'],
  sector_cannot_split: [403, 'This sector is not of this ledger, or cannot be in the split'],
  split_over_100: [400, 'The percents add up to more than 100'],
} as const;

export function sectorError(code: keyof typeof ERRORS): HttpException {
  const [status, message] = ERRORS[code];
  return new HttpException({ statusCode: status, message, code }, status);
}

const nullableMinor = (value: bigint | null) => (value === null ? null : toMinorNumber(value));

const toSector = (row: SectorRow, balance: bigint): Sector => ({
  id: row.id,
  name: row.name,
  kind: FROM_ROW[row.kind],
  targetMinor: nullableMinor(row.targetMinor),
  splitPercent: row.splitPercent?.toNumber() ?? null,
  splitAmountMinor: nullableMinor(row.splitAmountMinor),
  sort: row.sort,
  balanceMinor: toMinorNumber(balance),
});

/** Where savings are kept, as numbers only: no real money moves (dev-taki's 0004_savings.sql). */
@Injectable()
export class SectorsService {
  constructor(@Inject(PrismaService) private readonly prisma: PrismaService) {}

  async list({ id, canWrite }: RequestLedger): Promise<Sector[]> {
    const sectors = await this.read(id);
    if (sectors.length > 0 || !canWrite) return sectors;
    // Made by the version before the sectors, which still runs while the migration does.
    await this.prisma.$transaction((tx) => seedSectors(tx, id));
    return this.read(id);
  }

  /**
   * The average of the months with spending among the three before `month`. That month may not be
   * over, so it counts only when there is nothing before it.
   */
  async averageSpent(ledgerId: string, month: string): Promise<AverageSpent> {
    const rows = await this.prisma.$queryRaw<{ earlier: boolean; months: bigint; spent: bigint }[]>`
      SELECT spent_on < ${month}::date AS earlier,
        count(DISTINCT date_trunc('month', spent_on)) AS months,
        sum(amount_minor)::bigint AS spent
      FROM expense
      WHERE ledger_id = ${ledgerId}::uuid
        AND spent_on >= ${shiftMonth(month, -3)}::date AND spent_on < ${shiftMonth(month, 1)}::date
      GROUP BY earlier`;
    const used = rows.find((row) => row.earlier) ?? rows[0];
    return { averageMinor: used ? Math.round(Number(used.spent) / Number(used.months)) : null };
  }

  private async read(ledgerId: string): Promise<Sector[]> {
    const [rows, sums] = await Promise.all([
      this.prisma.savingsSector.findMany({
        where: { ledgerId },
        orderBy: [{ sort: 'asc' }, { name: 'asc' }, { id: 'asc' }],
      }),
      this.prisma.sectorEntry.groupBy({
        by: ['sectorId'],
        where: { sector: { ledgerId } },
        _sum: { amountMinor: true },
      }),
    ]);
    const balances = new Map(sums.map((s) => [s.sectorId, s._sum.amountMinor ?? 0n]));
    return rows.map((row) => toSector(row, balances.get(row.id) ?? 0n));
  }

  /** A new sector is not in the split yet. */
  async add(ledgerId: string, request: CreateSectorRequest): Promise<Sector> {
    const data =
      request.kind === 'family'
        ? { name: SEEDED_SECTOR_NAMES.family, kind: 'FAMILY' as const, sort: 6 }
        : { name: request.name, kind: 'CUSTOM' as const, sort: 100 };
    try {
      return toSector(await this.prisma.savingsSector.create({ data: { ledgerId, ...data } }), 0n);
    } catch (e) {
      if ((e as { code?: string }).code === 'P2002') throw sectorError('family_exists');
      throw e;
    }
  }

  async update(
    ledgerId: string,
    id: string,
    { name, targetMinor, sort }: UpdateSectorRequest,
  ): Promise<Sector> {
    const [row] = await this.prisma.savingsSector.updateManyAndReturn({
      where: { id, ledgerId },
      data: { name, targetMinor, sort },
    });
    if (!row) throw sectorError('sector_not_found');
    return toSector(row, await balanceOf(this.prisma, id));
  }

  /** Nothing disappears: a sector that holds money stays, and so does the unallocated one. */
  async remove(ledgerId: string, id: string): Promise<void> {
    await this.prisma.$transaction(async (tx) => {
      // Holds off new entries, which lock their sector too, until this is done.
      await tx.$queryRaw`SELECT id FROM savings_sector WHERE id = ${id}::uuid FOR UPDATE`;
      const sector = await tx.savingsSector.findFirst({ where: { id, ledgerId } });
      if (!sector) throw sectorError('sector_not_found');
      if (sector.kind === 'UNALLOCATED') throw sectorError('sector_required');
      if ((await balanceOf(tx, id)) !== 0n) throw sectorError('sector_has_money');
      await tx.savingsSector.delete({ where: { id } });
    });
  }

  /** Every split of the request is set, or none. Sectors that are not in it keep theirs. */
  async setSplits(ledgerId: string, splits: SectorSplitsRequest): Promise<void> {
    await this.prisma.$transaction(async (tx) => {
      // One change at a time per ledger: two at once could pass 100% together.
      await tx.$queryRaw`SELECT id FROM ledger WHERE id = ${ledgerId}::uuid FOR NO KEY UPDATE`;
      for (const { sectorId, percent = null, amountMinor = null } of splits) {
        const splitting = percent !== null || amountMinor !== null;
        const { count } = await tx.savingsSector.updateMany({
          where: { id: sectorId, ledgerId, ...(splitting && { kind: { not: 'UNALLOCATED' } }) },
          data: { splitPercent: percent, splitAmountMinor: amountMinor },
        });
        if (count === 0) throw sectorError('sector_cannot_split');
      }
      const { _sum } = await tx.savingsSector.aggregate({
        where: { ledgerId },
        _sum: { splitPercent: true },
      });
      if (_sum.splitPercent?.greaterThan(100)) throw sectorError('split_over_100');
    });
  }

  async withdraw(
    ledgerId: string,
    userId: string,
    { id, sectorId, amountMinor, ...entry }: WithdrawRequest,
  ): Promise<void> {
    await this.write(ledgerId, userId, entry, [{ id, sectorId, amountMinor: -amountMinor }]);
  }

  async move(
    ledgerId: string,
    userId: string,
    { outId, inId, fromId, toId, amountMinor, ...entry }: MoveRequest,
  ): Promise<void> {
    await this.write(ledgerId, userId, entry, [
      { id: outId, sectorId: fromId, amountMinor: -amountMinor },
      { id: inId, sectorId: toId, amountMinor },
    ]);
  }

  /**
   * Writes all the entries or none; each must be for a sector of this ledger. The same request again
   * from the same person changes nothing; ids used for anything else are refused.
   */
  private async write(
    ledgerId: string,
    userId: string,
    { month, note }: { month: string; note?: string },
    entries: { id: string; sectorId: string; amountMinor: number }[],
  ): Promise<void> {
    await this.prisma.$transaction(async (tx) => {
      // In one order, so that two requests with the same ids cannot wait for each other for ever.
      for (const id of entries.map((e) => e.id.toLowerCase()).sort()) await lockEntry(tx, id);
      const prior = await tx.sectorEntry.findMany({
        where: { id: { in: entries.map((e) => e.id) } },
        include: { sector: { select: { ledgerId: true } } },
      });
      if (prior.length > 0) {
        const same = entries.every((e) =>
          prior.some(
            (p) =>
              p.id === e.id.toLowerCase() &&
              p.sectorId === e.sectorId.toLowerCase() &&
              p.sector.ledgerId === ledgerId &&
              p.amountMinor === BigInt(e.amountMinor) &&
              toDateOnly(p.month) === month &&
              p.note === (note || null) &&
              p.createdById === userId,
          ),
        );
        if (!same) idTaken();
        return;
      }
      const ids = entries.map((e) => e.sectorId);
      if (!(await lockSectors(tx, ledgerId, ids))) throw sectorError('sector_not_found');
      await tx.sectorEntry.createMany({
        data: entries.map((e) => ({
          ...e,
          month: fromDateOnly(month),
          note: note || null,
          createdById: userId,
        })),
      });
    });
  }
}

async function balanceOf(tx: Tx, sectorId: string): Promise<bigint> {
  const { _sum } = await tx.sectorEntry.aggregate({
    where: { sectorId },
    _sum: { amountMinor: true },
  });
  return _sum.amountMinor ?? 0n;
}

/**
 * Whether all of them are sectors of this ledger. Locks them, in one order, so that none can be
 * deleted before the caller's entries are in.
 */
export async function lockSectors(tx: Tx, ledgerId: string, ids: string[]): Promise<boolean> {
  const found = await tx.$queryRaw<unknown[]>`
    SELECT id FROM savings_sector WHERE ledger_id = ${ledgerId}::uuid AND id = ANY(${ids}::uuid[])
    ORDER BY id FOR KEY SHARE`;
  return found.length === new Set(ids.map((id) => id.toLowerCase())).size;
}
