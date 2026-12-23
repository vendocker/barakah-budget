import type { AuthUser, LedgerSummary } from '@barakah/shared';
import { Controller, Get, Inject, NotFoundException, UseGuards } from '@nestjs/common';
import { CurrentUser } from '../auth/current-user.decorator.js';
import { CurrentLedger } from './current-ledger.decorator.js';
import { LedgerAccessGuard } from './ledger-access.guard.js';
import type { RequestLedger } from './ledger-request.js';
import { LedgersService } from './ledgers.service.js';

@Controller('ledgers')
export class LedgersController {
  constructor(@Inject(LedgersService) private readonly ledgers: LedgersService) {}

  /** The ledgers the signed-in user can read, their personal one first. */
  @Get()
  list(@CurrentUser() user: AuthUser): Promise<LedgerSummary[]> {
    return this.ledgers.list(user.id);
  }

  @Get(':ledgerId')
  @UseGuards(LedgerAccessGuard)
  async get(
    @CurrentUser() user: AuthUser,
    @CurrentLedger() { id }: RequestLedger,
  ): Promise<LedgerSummary> {
    const ledger = (await this.ledgers.list(user.id)).find((l) => l.id === id);
    // Only when access was lost between the guard and here.
    if (!ledger) {
      throw new NotFoundException({ message: 'Ledger not found', code: 'ledger_not_found' });
    }
    return ledger;
  }
}
