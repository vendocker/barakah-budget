import { Module } from '@nestjs/common';
import { AccountsService } from './accounts.service.js';
import { CategoriesService } from './categories.service.js';
import { LedgerAccessGuard } from './ledger-access.guard.js';
import {
  AccountsController,
  CategoriesController,
  TransactionsController,
} from './ledger-resources.controller.js';
import { LedgersController } from './ledgers.controller.js';
import { TransactionsService } from './transactions.service.js';

@Module({
  controllers: [
    LedgersController,
    AccountsController,
    CategoriesController,
    TransactionsController,
  ],
  providers: [LedgerAccessGuard, AccountsService, CategoriesService, TransactionsService],
})
export class LedgersModule {}
