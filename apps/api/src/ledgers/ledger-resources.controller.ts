import {
  type Account,
  type AuthUser,
  type Category,
  type CreateAccountRequest,
  CreateAccountRequestSchema,
  type CreateCategoryRequest,
  CreateCategoryRequestSchema,
  type CreateTransactionRequest,
  CreateTransactionRequestSchema,
  type Transaction,
  type TransactionListQuery,
  TransactionListQuerySchema,
  type TransactionPage,
  type UpdateAccountRequest,
  UpdateAccountRequestSchema,
  type UpdateCategoryRequest,
  UpdateCategoryRequestSchema,
  type UpdateTransactionRequest,
  UpdateTransactionRequestSchema,
} from '@barakah/shared';
import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Inject,
  Param,
  Patch,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import { CurrentUser } from '../auth/current-user.decorator.js';
import { ZodValidationPipe } from '../common/zod-validation.pipe.js';
import { AccountsService } from './accounts.service.js';
import { CategoriesService } from './categories.service.js';
import { CurrentLedger } from './current-ledger.decorator.js';
import { LedgerAccessGuard } from './ledger-access.guard.js';
import type { LedgerContext } from './ledger-request.js';
import { TransactionsService } from './transactions.service.js';

@UseGuards(LedgerAccessGuard)
@Controller('ledgers/:ledgerId/accounts')
export class AccountsController {
  constructor(@Inject(AccountsService) private readonly accounts: AccountsService) {}

  @Get()
  list(@CurrentLedger() ledger: LedgerContext): Promise<Account[]> {
    return this.accounts.list(ledger.id);
  }

  @Post()
  create(
    @CurrentLedger() ledger: LedgerContext,
    @Body(new ZodValidationPipe(CreateAccountRequestSchema)) body: CreateAccountRequest,
  ): Promise<Account> {
    return this.accounts.create(ledger.id, body);
  }

  @Patch(':id')
  update(
    @CurrentLedger() ledger: LedgerContext,
    @Param('id') id: string,
    @Body(new ZodValidationPipe(UpdateAccountRequestSchema)) body: UpdateAccountRequest,
  ): Promise<Account> {
    return this.accounts.update(ledger.id, id, body);
  }
}

@UseGuards(LedgerAccessGuard)
@Controller('ledgers/:ledgerId/categories')
export class CategoriesController {
  constructor(@Inject(CategoriesService) private readonly categories: CategoriesService) {}

  @Get()
  list(@CurrentLedger() ledger: LedgerContext): Promise<Category[]> {
    return this.categories.list(ledger.id);
  }

  @Post()
  create(
    @CurrentLedger() ledger: LedgerContext,
    @Body(new ZodValidationPipe(CreateCategoryRequestSchema)) body: CreateCategoryRequest,
  ): Promise<Category> {
    return this.categories.create(ledger.id, body);
  }

  @Patch(':id')
  update(
    @CurrentLedger() ledger: LedgerContext,
    @Param('id') id: string,
    @Body(new ZodValidationPipe(UpdateCategoryRequestSchema)) body: UpdateCategoryRequest,
  ): Promise<Category> {
    return this.categories.update(ledger.id, id, body);
  }
}

@UseGuards(LedgerAccessGuard)
@Controller('ledgers/:ledgerId/transactions')
export class TransactionsController {
  constructor(@Inject(TransactionsService) private readonly transactions: TransactionsService) {}

  @Get()
  list(
    @CurrentLedger() ledger: LedgerContext,
    @Query(new ZodValidationPipe(TransactionListQuerySchema)) query: TransactionListQuery,
  ): Promise<TransactionPage> {
    return this.transactions.list(ledger.id, query);
  }

  @Get(':id')
  get(@CurrentLedger() ledger: LedgerContext, @Param('id') id: string): Promise<Transaction> {
    return this.transactions.get(ledger.id, id);
  }

  @Post()
  create(
    @CurrentLedger() ledger: LedgerContext,
    @CurrentUser() user: AuthUser,
    @Body(new ZodValidationPipe(CreateTransactionRequestSchema)) body: CreateTransactionRequest,
  ): Promise<Transaction> {
    return this.transactions.create(ledger.id, user.id, body);
  }

  @Patch(':id')
  update(
    @CurrentLedger() ledger: LedgerContext,
    @Param('id') id: string,
    @Body(new ZodValidationPipe(UpdateTransactionRequestSchema)) body: UpdateTransactionRequest,
  ): Promise<Transaction> {
    return this.transactions.update(ledger.id, id, body);
  }

  @Delete(':id')
  @HttpCode(204)
  remove(@CurrentLedger() ledger: LedgerContext, @Param('id') id: string): Promise<void> {
    return this.transactions.remove(ledger.id, id);
  }
}
