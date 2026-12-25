import {
  type AuthUser,
  type AverageSpent,
  type CreateSectorRequest,
  CreateSectorRequestSchema,
  type MoveRequest,
  MoveRequestSchema,
  OpenMonthSchema,
  type Sector,
  type SectorSplitsRequest,
  SectorSplitsRequestSchema,
  type UpdateSectorRequest,
  UpdateSectorRequestSchema,
  type WithdrawRequest,
  WithdrawRequestSchema,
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
  Put,
  Query,
  UseGuards,
} from '@nestjs/common';
import { CurrentUser } from '../auth/current-user.decorator.js';
import { ZodValidationPipe } from '../common/zod-validation.pipe.js';
import { CurrentLedger } from '../ledgers/current-ledger.decorator.js';
import { LedgerAccessGuard } from '../ledgers/ledger-access.guard.js';
import type { RequestLedger } from '../ledgers/ledger-request.js';
import { LedgerWrite } from '../ledgers/ledger-write.decorator.js';
import { sectorError, SectorsService } from './sectors.service.js';

/** A malformed id is no sector of this ledger. */
const IdPipe = new ParseUUIDPipe({ exceptionFactory: () => sectorError('sector_not_found') });

@Controller('ledgers/:ledgerId')
@UseGuards(LedgerAccessGuard)
export class SectorsController {
  constructor(@Inject(SectorsService) private readonly sectors: SectorsService) {}

  @Get('sectors')
  list(@CurrentLedger() ledger: RequestLedger): Promise<Sector[]> {
    return this.sectors.list(ledger);
  }

  @Get('average-spent')
  averageSpent(
    @CurrentLedger() { id: ledgerId }: RequestLedger,
    @Query('month', new ZodValidationPipe(OpenMonthSchema)) month: string,
  ): Promise<AverageSpent> {
    return this.sectors.averageSpent(ledgerId, month);
  }

  @Post('sectors')
  @LedgerWrite()
  add(
    @CurrentLedger() { id: ledgerId }: RequestLedger,
    @Body(new ZodValidationPipe(CreateSectorRequestSchema)) body: CreateSectorRequest,
  ): Promise<Sector> {
    return this.sectors.add(ledgerId, body);
  }

  @Patch('sectors/:id')
  @LedgerWrite()
  update(
    @CurrentLedger() { id: ledgerId }: RequestLedger,
    @Param('id', IdPipe) id: string,
    @Body(new ZodValidationPipe(UpdateSectorRequestSchema)) body: UpdateSectorRequest,
  ): Promise<Sector> {
    return this.sectors.update(ledgerId, id, body);
  }

  @Delete('sectors/:id')
  @HttpCode(204)
  @LedgerWrite()
  remove(
    @CurrentLedger() { id: ledgerId }: RequestLedger,
    @Param('id', IdPipe) id: string,
  ): Promise<void> {
    return this.sectors.remove(ledgerId, id);
  }

  @Put('sector-splits')
  @HttpCode(204)
  @LedgerWrite()
  setSplits(
    @CurrentLedger() { id: ledgerId }: RequestLedger,
    @Body(new ZodValidationPipe(SectorSplitsRequestSchema)) body: SectorSplitsRequest,
  ): Promise<void> {
    return this.sectors.setSplits(ledgerId, body);
  }

  @Post('sector-entries/withdraw')
  @HttpCode(204)
  @LedgerWrite()
  withdraw(
    @CurrentLedger() { id: ledgerId }: RequestLedger,
    @CurrentUser() user: AuthUser,
    @Body(new ZodValidationPipe(WithdrawRequestSchema)) body: WithdrawRequest,
  ): Promise<void> {
    return this.sectors.withdraw(ledgerId, user.id, body);
  }

  @Post('sector-entries/move')
  @HttpCode(204)
  @LedgerWrite()
  move(
    @CurrentLedger() { id: ledgerId }: RequestLedger,
    @CurrentUser() user: AuthUser,
    @Body(new ZodValidationPipe(MoveRequestSchema)) body: MoveRequest,
  ): Promise<void> {
    return this.sectors.move(ledgerId, user.id, body);
  }
}
