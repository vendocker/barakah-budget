import { Module } from '@nestjs/common';
import { LedgersModule } from '../ledgers/ledgers.module.js';
import { Clock } from '../common/clock.js';
import { MonthCloseController } from './month-close.controller.js';
import { MonthCloseService } from './month-close.service.js';
import { SectorsController } from './sectors.controller.js';
import { SectorsService } from './sectors.service.js';

@Module({
  imports: [LedgersModule],
  controllers: [SectorsController, MonthCloseController],
  providers: [SectorsService, MonthCloseService, Clock],
})
export class SavingsModule {}
