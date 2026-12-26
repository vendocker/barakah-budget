import { type AuthUser, type CloseMonthRequest, CloseMonthRequestSchema } from '@barakah/shared';
import { Body, Controller, Get, HttpCode, Inject, Param, Post, UseGuards } from '@nestjs/common';
import { CurrentUser } from '../auth/current-user.decorator.js';
import { ZodValidationPipe } from '../common/zod-validation.pipe.js';
import { CurrentLedger } from '../ledgers/current-ledger.decorator.js';
import { LedgerAccessGuard } from '../ledgers/ledger-access.guard.js';
import type { RequestLedger } from '../ledgers/ledger-request.js';
import { LedgerWrite } from '../ledgers/ledger-write.decorator.js';
import { MonthCloseService } from './month-close.service.js';

@Controller('ledgers/:ledgerId')
@UseGuards(LedgerAccessGuard)
export class MonthCloseController {
  constructor(@Inject(MonthCloseService) private readonly closes: MonthCloseService) {}

  @Get('month-closes')
  list(@CurrentLedger() { id: ledgerId }: RequestLedger): Promise<string[]> {
    return this.closes.list(ledgerId);
  }

  @Post('months/:month/close')
  @HttpCode(204)
  @LedgerWrite()
  close(
    @CurrentLedger() ledger: RequestLedger,
    @CurrentUser() user: AuthUser,
    @Param('month') month: string,
    @Body(new ZodValidationPipe(CloseMonthRequestSchema)) { entries }: CloseMonthRequest,
  ): Promise<void> {
    return this.closes.close(ledger, user, month, entries);
  }
}
