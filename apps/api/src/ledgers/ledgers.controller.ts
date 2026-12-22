import type { AuthUser, Ledger } from '@barakah/shared';
import { Controller, Get, Inject } from '@nestjs/common';
import { CurrentUser } from '../auth/current-user.decorator.js';
import { PrismaService } from '../prisma/prisma.service.js';

@Controller('ledgers')
export class LedgersController {
  constructor(@Inject(PrismaService) private readonly prisma: PrismaService) {}

  /** The ledgers the signed-in user belongs to. */
  @Get()
  async list(@CurrentUser() user: AuthUser): Promise<Ledger[]> {
    const memberships = await this.prisma.ledgerMember.findMany({
      where: { userId: user.id },
      orderBy: { createdAt: 'asc' },
      select: { role: true, ledger: { select: { id: true, name: true, currencyCode: true } } },
    });
    return memberships.map((m) => ({ ...m.ledger, role: m.role }));
  }
}
