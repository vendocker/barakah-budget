import { createParamDecorator, type ExecutionContext } from '@nestjs/common';
import type { LedgerRequest, RequestLedger } from './ledger-request.js';

/** The ledger from the URL, already checked by LedgerAccessGuard. */
export const CurrentLedger = createParamDecorator(
  (_data: unknown, ctx: ExecutionContext): RequestLedger =>
    ctx.switchToHttp().getRequest<LedgerRequest>().ledger as RequestLedger,
);
