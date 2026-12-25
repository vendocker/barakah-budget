import { Module } from '@nestjs/common';
import { LedgersModule } from '../ledgers/ledgers.module.js';
import { ClockModule } from '../common/clock.module.js';
import { MonthCloseController } from './month-close.controller.js';
import { MonthCloseService } from './month-close.service.js';
import { SectorsController } from './sectors.controller.js';
import { SectorsService } from './sectors.service.js';

@Module({
  imports: [LedgersModule, ClockModule],
  controllers: [SectorsController, MonthCloseController],
  providers: [SectorsService, MonthCloseService],
})
export class SavingsModule {}
