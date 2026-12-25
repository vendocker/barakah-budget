import { checkDate, idTaken, lockEntry } from './entry.js';
import {
  type CreateTransferRequest,
  type CreatedTransfer,
  type TransferSide,
} from '@barakah/shared';
import {
  BadRequestException,
  ForbiddenException,
  NotFoundException,
  Inject,
  Injectable,
} from '@nestjs/common';
import { fromDateOnly, toDateOnly } from '../common/dates.js';
import { toMinorNumber } from '../common/money.js';
import type { RequestLedger } from '../ledgers/ledger-request.js';
import { MonthsService } from '../months/months.service.js';
import { LedgerAccessService } from '../ledgers/ledger-access.service.js';
import { PrismaService } from '../prisma/prisma.service.js';

const transferError = (code: string, message: string, status: number) =>
  status === 400
    ? new BadRequestException({ message, code })
    : new ForbiddenException({ message, code });

@Injectable()
export class TransfersService {
  constructor(
    @Inject(PrismaService) private readonly prisma: PrismaService,
    @Inject(LedgerAccessService) private readonly access: LedgerAccessService,
    @Inject(MonthsService) private readonly months: MonthsService,
  ) {}

  async list(userId: string, ledger: RequestLedger, month: string): Promise<TransferSide[]> {
    const start = fromDateOnly(month);
    const end = new Date(Date.UTC(start.getUTCFullYear(), start.getUTCMonth() + 1, 1));
    const counterpartFields = {
      owner: { select: { displayName: true } },
      household: {
        select: { name: true, members: { where: { userId }, select: { userId: true } } },
      },
    };
    const rows = await this.prisma.transfer.findMany({
      where: {
        transferredOn: { gte: start, lt: end },
        OR: [{ fromLedgerId: ledger.id }, { toLedgerId: ledger.id }],
      },
      include: {
        fromLedger: { select: counterpartFields },
        toLedger: { select: counterpartFields },
      },
      orderBy: [{ transferredOn: 'desc' }, { id: 'desc' }],
    });
    return rows.map((row): TransferSide => {
      const counterpart = row.fromLedgerId === ledger.id ? row.toLedger : row.fromLedger;
      const home = counterpart?.household;
      return {
        id: row.id,
        direction: row.toLedgerId === ledger.id ? 'in' : 'out',
        counterpartName:
          counterpart?.owner?.displayName ?? (home?.members.length ? home.name : null),
        amountMinor: toMinorNumber(row.amountMinor),
        transferredOn: toDateOnly(row.transferredOn),
      };
    });
  }

  async add(
    userId: string,
    body: CreateTransferRequest,
    timezone: string,
  ): Promise<CreatedTransfer> {
    const row = await this.prisma.$transaction(async (tx) => {
      await lockEntry(tx, body.id);
      const prior = await tx.transfer.findUnique({ where: { id: body.id } });
      if (prior) {
        if (
          prior.createdById !== userId ||
          prior.fromLedgerId !== body.fromLedgerId ||
          prior.toLedgerId !== body.toLedgerId ||
          prior.amountMinor !== BigInt(body.amountMinor) ||
          toDateOnly(prior.transferredOn) !== body.transferredOn
        )
          idTaken();
        return prior;
      }
      if (body.fromLedgerId === body.toLedgerId) {
        throw transferError('transfer_same_ledger', 'A ledger cannot transfer to itself', 400);
      }
      const [from, to] = await Promise.all([
        this.access.resolve(userId, body.fromLedgerId, tx),
        this.access.resolve(userId, body.toLedgerId, tx),
      ]);
      if (!from || !to)
        throw new NotFoundException({ message: 'Ledger not found', code: 'ledger_not_found' });
      if (!from.canWrite || !to.canWrite) {
        throw transferError('read_only', 'You cannot write to both ledgers', 403);
      }
      if (from.kind === to.kind) {
        throw transferError(
          'transfer_invalid_ledgers',
          'A transfer needs one personal and one household ledger',
          400,
        );
      }
      const month = await checkDate(tx, timezone, body.transferredOn, from.id, to.id);
      // Use the same lock order for transfers in either direction.
      for (const ledger of [from, to].sort((a, b) => a.id.localeCompare(b.id))) {
        await this.months.ensureInTransaction(tx, ledger, month);
      }
      return tx.transfer.create({
        data: {
          id: body.id,
          fromLedgerId: from.id,
          toLedgerId: to.id,
          amountMinor: BigInt(body.amountMinor),
          transferredOn: fromDateOnly(body.transferredOn),
          createdById: userId,
        },
      });
    });
    return {
      id: row.id,
      amountMinor: toMinorNumber(row.amountMinor),
      transferredOn: toDateOnly(row.transferredOn),
    };
  }
}
