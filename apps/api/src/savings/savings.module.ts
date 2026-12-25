import { Module } from '@nestjs/common';
import { LedgersModule } from '../ledgers/ledgers.module.js';
import { SectorsController } from './sectors.controller.js';
import { SectorsService } from './sectors.service.js';

@Module({
  imports: [LedgersModule],
  controllers: [SectorsController],
  providers: [SectorsService],
})
export class SavingsModule {}
