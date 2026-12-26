import {
  CreateTransferRequestSchema,
  MonthKeySchema,
  type CreatedTransfer,
  type CreateTransferRequest,
  type TransferSide,
} from '@barakah/shared';
import { Body, Controller, Get, Inject, Post, Query, UseGuards } from '@nestjs/common';
import { CurrentUser } from '../auth/current-user.decorator.js';
import type { AuthUser } from '@barakah/shared';
import { ZodValidationPipe } from '../common/zod-validation.pipe.js';
import { CurrentLedger } from '../ledgers/current-ledger.decorator.js';
import { LedgerAccessGuard } from '../ledgers/ledger-access.guard.js';
import type { RequestLedger } from '../ledgers/ledger-request.js';
import { TransfersService } from './transfers.service.js';

@Controller()
export class TransfersController {
  constructor(@Inject(TransfersService) private readonly transfers: TransfersService) {}

  @Get('ledgers/:ledgerId/transfers')
  @UseGuards(LedgerAccessGuard)
  list(
    @CurrentUser() user: AuthUser,
    @CurrentLedger() ledger: RequestLedger,
    @Query('month', new ZodValidationPipe(MonthKeySchema)) month: string,
  ): Promise<TransferSide[]> {
    return this.transfers.list(user.id, ledger, month);
  }

  @Post('transfers')
  add(
    @CurrentUser() user: AuthUser,
    @Body(new ZodValidationPipe(CreateTransferRequestSchema)) body: CreateTransferRequest,
  ): Promise<CreatedTransfer> {
    return this.transfers.add(user.id, body, user.timezone);
  }
}
