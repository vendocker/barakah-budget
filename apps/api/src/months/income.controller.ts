import {
  type CreateIncomeLineRequest,
  CreateIncomeLineRequestSchema,
  type IncomeLine,
  type UpdateIncomeLineRequest,
  UpdateIncomeLineRequestSchema,
} from '@barakah/shared';
import {
  Body,
  Controller,
  Delete,
  HttpCode,
  Inject,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  UseGuards,
} from '@nestjs/common';
import { ZodValidationPipe } from '../common/zod-validation.pipe.js';
import { CurrentLedger } from '../ledgers/current-ledger.decorator.js';
import { LedgerAccessGuard } from '../ledgers/ledger-access.guard.js';
import type { RequestLedger } from '../ledgers/ledger-request.js';
import { LedgerWrite } from '../ledgers/ledger-write.decorator.js';
import { lineNotFound, MonthsService } from './months.service.js';

/** A malformed id is no line of this ledger. */
const IdPipe = new ParseUUIDPipe({ exceptionFactory: lineNotFound });

@Controller('ledgers/:ledgerId/income-lines')
@UseGuards(LedgerAccessGuard)
export class IncomeController {
  constructor(@Inject(MonthsService) private readonly months: MonthsService) {}

  @Post()
  @LedgerWrite()
  add(
    @CurrentLedger() ledger: RequestLedger,
    @Body(new ZodValidationPipe(CreateIncomeLineRequestSchema)) body: CreateIncomeLineRequest,
  ): Promise<IncomeLine> {
    return this.months.addIncomeLine(ledger, body);
  }

  @Patch(':id')
  @LedgerWrite()
  update(
    @CurrentLedger() { id: ledgerId }: RequestLedger,
    @Param('id', IdPipe) id: string,
    @Body(new ZodValidationPipe(UpdateIncomeLineRequestSchema)) body: UpdateIncomeLineRequest,
  ): Promise<IncomeLine> {
    return this.months.updateIncomeLine(ledgerId, id, body);
  }

  @Delete(':id')
  @HttpCode(204)
  @LedgerWrite()
  remove(
    @CurrentLedger() { id: ledgerId }: RequestLedger,
    @Param('id', IdPipe) id: string,
  ): Promise<void> {
    return this.months.deleteIncomeLine(ledgerId, id);
  }
}
