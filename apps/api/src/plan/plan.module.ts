import { Module } from '@nestjs/common';
import { LedgersModule } from '../ledgers/ledgers.module.js';
import { MonthsModule } from '../months/months.module.js';
import { PlanItemsController } from './plan-items.controller.js';
import { PlanService } from './plan.service.js';
import { VerdictsController } from './verdicts.controller.js';

@Module({
  imports: [LedgersModule, MonthsModule],
  controllers: [PlanItemsController, VerdictsController],
  providers: [PlanService],
})
export class PlanModule {}
