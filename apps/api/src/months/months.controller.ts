import {
  type MonthView,
  OpenMonthSchema,
  type UpdateMonthRequest,
  UpdateMonthRequestSchema,
} from '@barakah/shared';
import { Body, Controller, Get, Inject, Param, Patch, UseGuards } from '@nestjs/common';
import { ZodValidationPipe } from '../common/zod-validation.pipe.js';
import { CurrentLedger } from '../ledgers/current-ledger.decorator.js';
import { LedgerAccessGuard } from '../ledgers/ledger-access.guard.js';
import type { RequestLedger } from '../ledgers/ledger-request.js';
import { LedgerWrite } from '../ledgers/ledger-write.decorator.js';
import { MonthsService } from './months.service.js';

const MonthPipe = new ZodValidationPipe(OpenMonthSchema);

@Controller('ledgers/:ledgerId/months')
@UseGuards(LedgerAccessGuard)
export class MonthsController {
  constructor(@Inject(MonthsService) private readonly months: MonthsService) {}

  /** The months that were opened, oldest first. */
  @Get()
  list(@CurrentLedger() { id: ledgerId }: RequestLedger): Promise<string[]> {
    return this.months.list(ledgerId);
  }

  @Get(':month')
  get(
    @CurrentLedger() ledger: RequestLedger,
    @Param('month', MonthPipe) month: string,
  ): Promise<MonthView> {
    return this.months.view(ledger, month);
  }

  @Patch(':month')
  @LedgerWrite()
  update(
    @CurrentLedger() ledger: RequestLedger,
    @Param('month', MonthPipe) month: string,
    @Body(new ZodValidationPipe(UpdateMonthRequestSchema)) body: UpdateMonthRequest,
  ): Promise<MonthView> {
    return this.months.setSavingGoal(ledger, month, body.savingGoalMinor);
  }
}
