import { Module } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { ThrottlerModule } from '@nestjs/throttler';
import { API_ENV } from '../config/config.module.js';
import type { ApiEnv } from '../config/env.schema.js';
import { MailModule } from '../mail/mail.module.js';
import { AuthController } from './auth.controller.js';
import { AuthService } from './auth.service.js';
import { EmailLinkService } from './email-link.service.js';
import { SessionGuard } from './session.guard.js';
import { UsersService } from './users.service.js';

@Module({
  imports: [
    MailModule,
    ThrottlerModule.forRootAsync({
      inject: [API_ENV],
      useFactory: (env: ApiEnv) => [{ ttl: 60_000, limit: env.AUTH_THROTTLE_LIMIT }],
    }),
  ],
  controllers: [AuthController],
  providers: [
    AuthService,
    UsersService,
    EmailLinkService,
    { provide: APP_GUARD, useClass: SessionGuard },
  ],
  exports: [AuthService],
})
export class AuthModule {}
