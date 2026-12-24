import {
  ItemKeySchema,
  type SaveVerdictRequest,
  SaveVerdictRequestSchema,
  type Verdict,
} from '@barakah/shared';
import { Body, Controller, Get, Inject, Param, Put, UseGuards } from '@nestjs/common';
import { ZodValidationPipe } from '../common/zod-validation.pipe.js';
import { CurrentLedger } from '../ledgers/current-ledger.decorator.js';
import { LedgerAccessGuard } from '../ledgers/ledger-access.guard.js';
import type { RequestLedger } from '../ledgers/ledger-request.js';
import { LedgerWrite } from '../ledgers/ledger-write.decorator.js';
import { PlanService } from './plan.service.js';

const ItemKeyPipe = new ZodValidationPipe(ItemKeySchema);

@Controller('ledgers/:ledgerId/verdicts')
@UseGuards(LedgerAccessGuard)
export class VerdictsController {
  constructor(@Inject(PlanService) private readonly plan: PlanService) {}

  @Get(':itemKey')
  get(
    @CurrentLedger() { id: ledgerId }: RequestLedger,
    @Param('itemKey', ItemKeyPipe) itemKey: string,
  ): Promise<Verdict> {
    return this.plan.verdict(ledgerId, itemKey);
  }

  @Put(':itemKey')
  @LedgerWrite()
  save(
    @CurrentLedger() { id: ledgerId }: RequestLedger,
    @Param('itemKey', ItemKeyPipe) itemKey: string,
    @Body(new ZodValidationPipe(SaveVerdictRequestSchema)) body: SaveVerdictRequest,
  ): Promise<Verdict> {
    return this.plan.saveVerdict(ledgerId, itemKey, body);
  }
}
