import {
  type AuthUser,
  type CreatePlanItemRequest,
  CreatePlanItemRequestSchema,
  MonthKeySchema,
  type PlanItem,
  type UpdatePlanItemRequest,
  UpdatePlanItemRequestSchema,
} from '@barakah/shared';
import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Inject,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import { CurrentUser } from '../auth/current-user.decorator.js';
import { ZodValidationPipe } from '../common/zod-validation.pipe.js';
import { CurrentLedger } from '../ledgers/current-ledger.decorator.js';
import { LedgerAccessGuard } from '../ledgers/ledger-access.guard.js';
import type { RequestLedger } from '../ledgers/ledger-request.js';
import { LedgerWrite } from '../ledgers/ledger-write.decorator.js';
import { itemNotFound, PlanService } from './plan.service.js';

/** A malformed id is no item of this ledger. */
const IdPipe = new ParseUUIDPipe({ exceptionFactory: itemNotFound });

@Controller('ledgers/:ledgerId/plan-items')
@UseGuards(LedgerAccessGuard)
export class PlanItemsController {
  constructor(@Inject(PlanService) private readonly plan: PlanService) {}

  @Get()
  list(
    @CurrentLedger() { id: ledgerId }: RequestLedger,
    @Query('month', new ZodValidationPipe(MonthKeySchema)) month: string,
  ): Promise<PlanItem[]> {
    return this.plan.items(ledgerId, month);
  }

  @Post()
  @LedgerWrite()
  add(
    @CurrentLedger() ledger: RequestLedger,
    @CurrentUser() user: AuthUser,
    @Body(new ZodValidationPipe(CreatePlanItemRequestSchema)) body: CreatePlanItemRequest,
  ): Promise<PlanItem> {
    return this.plan.add(ledger, user.id, body);
  }

  @Patch(':id')
  @LedgerWrite()
  update(
    @CurrentLedger() { id: ledgerId }: RequestLedger,
    @Param('id', IdPipe) id: string,
    @Body(new ZodValidationPipe(UpdatePlanItemRequestSchema)) body: UpdatePlanItemRequest,
  ): Promise<PlanItem> {
    return this.plan.update(ledgerId, id, body);
  }

  @Delete(':id')
  @HttpCode(204)
  @LedgerWrite()
  remove(
    @CurrentLedger() { id: ledgerId }: RequestLedger,
    @Param('id', IdPipe) id: string,
  ): Promise<void> {
    return this.plan.remove(ledgerId, id);
  }
}
