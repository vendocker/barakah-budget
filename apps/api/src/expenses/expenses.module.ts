import { Module } from '@nestjs/common';
import { LedgersModule } from '../ledgers/ledgers.module.js';
import { MonthsModule } from '../months/months.module.js';
import { ExpensesController } from './expenses.controller.js';
import { TransfersController } from './transfers.controller.js';
import { ExpensesService } from './expenses.service.js';
import { TransfersService } from './transfers.service.js';

@Module({
  imports: [LedgersModule, MonthsModule],
  controllers: [ExpensesController, TransfersController],
  providers: [ExpensesService, TransfersService],
})
export class ExpensesModule {}
