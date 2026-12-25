import {
  CreateExpenseRequestSchema,
  MonthKeySchema,
  type Expense,
  type CreateExpenseRequest,
} from '@barakah/shared';
import { Body, Controller, Get, Inject, Post, Query, UseGuards } from '@nestjs/common';
import { CurrentUser } from '../auth/current-user.decorator.js';
import type { AuthUser } from '@barakah/shared';
import { ZodValidationPipe } from '../common/zod-validation.pipe.js';
import { CurrentLedger } from '../ledgers/current-ledger.decorator.js';
import { LedgerAccessGuard } from '../ledgers/ledger-access.guard.js';
import type { RequestLedger } from '../ledgers/ledger-request.js';
import { LedgerWrite } from '../ledgers/ledger-write.decorator.js';
import { ExpensesService } from './expenses.service.js';

@Controller('ledgers/:ledgerId/expenses')
@UseGuards(LedgerAccessGuard)
export class ExpensesController {
  constructor(@Inject(ExpensesService) private readonly expenses: ExpensesService) {}

  @Get()
  list(
    @CurrentLedger() { id }: RequestLedger,
    @Query('month', new ZodValidationPipe(MonthKeySchema)) month: string,
  ): Promise<Expense[]> {
    return this.expenses.list(id, month);
  }

  @Post()
  @LedgerWrite()
  add(
    @CurrentLedger() ledger: RequestLedger,
    @CurrentUser() user: AuthUser,
    @Body(new ZodValidationPipe(CreateExpenseRequestSchema)) body: CreateExpenseRequest,
  ): Promise<Expense> {
    return this.expenses.add(ledger, user.id, body, user.timezone);
  }
}
