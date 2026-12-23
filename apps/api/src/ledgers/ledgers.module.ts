import { Module } from '@nestjs/common';
import { LedgerAccessGuard } from './ledger-access.guard.js';
import { LedgerAccessService } from './ledger-access.service.js';
import { LedgersController } from './ledgers.controller.js';
import { LedgersService } from './ledgers.service.js';

/** Other modules with `:ledgerId` routes import this one to use LedgerAccessGuard. */
@Module({
  controllers: [LedgersController],
  providers: [LedgerAccessService, LedgerAccessGuard, LedgersService],
  exports: [LedgerAccessService, LedgerAccessGuard],
})
export class LedgersModule {}
