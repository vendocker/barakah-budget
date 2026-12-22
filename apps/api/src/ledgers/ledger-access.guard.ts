import {
  type CanActivate,
  type ExecutionContext,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';
import type { LedgerRequest } from './ledger-request.js';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Lets only members of `:ledgerId` through. Everyone else gets 404, so ledgers can't be probed. */
@Injectable()
export class LedgerAccessGuard implements CanActivate {
  constructor(
    @Inject(PrismaService) private readonly prisma: Pick<PrismaService, 'ledgerMember'>,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const req = context.switchToHttp().getRequest<LedgerRequest>();
    const ledgerId = req.params.ledgerId;
    const userId = req.user?.id;
    if (!ledgerId || !userId || !UUID.test(ledgerId))
      throw new NotFoundException('Ledger not found');

    const member = await this.prisma.ledgerMember.findUnique({
      where: { ledgerId_userId: { ledgerId, userId } },
      select: { role: true, ledger: { select: { currencyCode: true } } },
    });
    if (!member) throw new NotFoundException('Ledger not found');
    req.ledger = { id: ledgerId, role: member.role, currencyCode: member.ledger.currencyCode };
    return true;
  }
}
