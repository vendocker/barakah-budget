import { type DynamicModule, Module } from '@nestjs/common';
import { AuthModule } from './auth/auth.module.js';
import { ConfigModule } from './config/config.module.js';
import type { ApiEnv } from './config/env.schema.js';
import { HealthModule } from './health/health.module.js';
import { ExpensesModule } from './expenses/expenses.module.js';
import { HouseholdsModule } from './households/households.module.js';
import { LedgersModule } from './ledgers/ledgers.module.js';
import { MonthsModule } from './months/months.module.js';
import { PlanModule } from './plan/plan.module.js';
import { PrismaModule } from './prisma/prisma.module.js';
import { ProfileModule } from './profile/profile.module.js';
import { RemindersModule } from './reminders/reminders.module.js';
import { SavingsModule } from './savings/savings.module.js';

@Module({})
export class AppModule {
  static register(env: ApiEnv): DynamicModule {
    return {
      module: AppModule,
      imports: [
        ConfigModule.forRoot(env),
        PrismaModule,
        AuthModule,
        HouseholdsModule,
        LedgersModule,
        MonthsModule,
        PlanModule,
        ExpensesModule,
        SavingsModule,
        ProfileModule,
        RemindersModule,
        HealthModule,
      ],
    };
  }
}
