import { Module } from '@nestjs/common';
import { LedgersModule } from '../ledgers/ledgers.module.js';
import { IncomeController } from './income.controller.js';
import { MonthsController } from './months.controller.js';
import { MonthsService } from './months.service.js';
import { StatusInputsService } from './status-inputs.service.js';

@Module({
  imports: [LedgersModule],
  controllers: [MonthsController, IncomeController],
  providers: [MonthsService, StatusInputsService],
  exports: [MonthsService, StatusInputsService],
})
export class MonthsModule {}
