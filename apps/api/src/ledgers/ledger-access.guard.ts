import {
  type CanActivate,
  type ExecutionContext,
  ForbiddenException,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { LedgerAccessService } from './ledger-access.service.js';
import type { LedgerRequest } from './ledger-request.js';
import { LEDGER_WRITE } from './ledger-write.decorator.js';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * Guards every `:ledgerId` route. Someone who can't read the ledger gets 404, so ledgers can't be
 * probed; someone who can only read it gets 403 on everything but GET and HEAD, and on any route
 * marked @LedgerWrite().
 */
@Injectable()
export class LedgerAccessGuard implements CanActivate {
  constructor(
    @Inject(Reflector) private readonly reflector: Reflector,
    @Inject(LedgerAccessService) private readonly access: LedgerAccessService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const req = context.switchToHttp().getRequest<LedgerRequest>();
    const ledgerId = req.params.ledgerId;
    const userId = req.user?.id;
    const ledger =
      ledgerId && userId && UUID.test(ledgerId)
        ? await this.access.resolve(userId, ledgerId)
        : null;
    if (!ledger) {
      throw new NotFoundException({ message: 'Ledger not found', code: 'ledger_not_found' });
    }

    const writes =
      !['GET', 'HEAD'].includes(req.method) ||
      this.reflector.getAllAndOverride<boolean>(LEDGER_WRITE, [
        context.getHandler(),
        context.getClass(),
      ]);
    if (writes && !ledger.canWrite) {
      throw new ForbiddenException({
        message: 'You can only view this ledger',
        code: 'read_only',
      });
    }
    req.ledger = ledger;
    return true;
  }
}
