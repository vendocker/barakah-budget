import type { LedgerSummary } from '@barakah/shared';
import { Inject, Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';

@Injectable()
export class LedgersService {
  constructor(@Inject(PrismaService) private readonly prisma: PrismaService) {}

  /**
   * Every ledger the user can read: their own, then the household they run, then the households
   * they only view by name (dev-taki's order; the web opens the first household by default).
   */
  async list(userId: string): Promise<LedgerSummary[]> {
    const ledgers = await this.prisma.ledger.findMany({
      where: { OR: [{ ownerId: userId }, { household: { members: { some: { userId } } } }] },
      select: {
        id: true,
        household: {
          select: {
            id: true,
            name: true,
            ownerId: true,
            members: { where: { userId }, select: { role: true } },
          },
        },
      },
    });
    const rank = (l: LedgerSummary) => (!l.household ? 0 : l.household.role === 'partner' ? 1 : 2);
    return ledgers
      .map(({ id, household }): LedgerSummary => {
        if (!household) return { id, kind: 'personal', household: null, canWrite: true };
        const canWrite = household.members[0]?.role === 'PARTNER';
        return {
          id,
          kind: 'household',
          household: {
            id: household.id,
            name: household.name,
            ownerId: household.ownerId,
            role: canWrite ? 'partner' : 'viewer',
          },
          canWrite,
        };
      })
      .sort(
        (a, b) =>
          rank(a) - rank(b) || (a.household?.name ?? '').localeCompare(b.household?.name ?? ''),
      );
  }
}
