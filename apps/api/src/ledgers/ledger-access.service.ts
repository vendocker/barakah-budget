import { Inject, Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';
import type { RequestLedger } from './ledger-request.js';

/**
 * Who may use a ledger (dev-taki's row-level security): the owner of a personal ledger, or any
 * member of the household. Partners write, viewers only read.
 */
@Injectable()
export class LedgerAccessService {
  constructor(@Inject(PrismaService) private readonly prisma: Pick<PrismaService, 'ledger'>) {}

  /** The ledger as this user may use it; null when they may not even know it exists. */
  async resolve(
    userId: string,
    ledgerId: string,
    db: Pick<PrismaService, 'ledger'> = this.prisma,
  ): Promise<RequestLedger | null> {
    const ledger = await db.ledger.findUnique({
      where: { id: ledgerId },
      select: {
        id: true,
        kind: true,
        ownerId: true,
        householdId: true,
        household: {
          select: { members: { where: { userId }, select: { userId: true, role: true } } },
        },
      },
    });
    if (!ledger) return null;
    if (ledger.kind === 'PERSONAL') {
      if (ledger.ownerId !== userId) return null;
      return { id: ledger.id, kind: 'personal', householdId: null, canWrite: true };
    }
    const member = ledger.household?.members.find((m) => m.userId === userId);
    if (!member) return null;
    return {
      id: ledger.id,
      kind: 'household',
      householdId: ledger.householdId,
      canWrite: member.role === 'PARTNER',
    };
  }
}
