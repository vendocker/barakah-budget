import { Module } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { ThrottlerModule } from '@nestjs/throttler';
import { API_ENV } from '../config/config.module.js';
import type { ApiEnv } from '../config/env.schema.js';
import { MailModule } from '../mail/mail.module.js';
import { SmsModule } from '../sms/sms.module.js';
import { DAY_MS } from './auth-throttler.guard.js';
import { AuthController } from './auth.controller.js';
import { AuthService } from './auth.service.js';
import { EmailLinkService } from './email-link.service.js';
import { GoogleController } from './google.controller.js';
import { GoogleService } from './google.service.js';
import { PhoneService } from './phone.service.js';
import { SessionGuard } from './session.guard.js';
import { UsersService } from './users.service.js';

/** Codes one address can ask for in a day. Many people share one on mobile internet. */
const SMS_PER_IP = 100;

@Module({
  imports: [
    MailModule,
    SmsModule,
    ThrottlerModule.forRootAsync({
      inject: [API_ENV],
      useFactory: (env: ApiEnv) => [
        { ttl: 60_000, limit: env.AUTH_THROTTLE_LIMIT },
        {
          name: 'sms',
          ttl: DAY_MS,
          limit: SMS_PER_IP,
          // Each request counts for a day; by default the whole address would be out for one.
          blockDuration: 0,
          skipIf: (context) =>
            context.getHandler().name !== AuthController.prototype.sendPhoneCode.name,
        },
      ],
    }),
  ],
  controllers: [AuthController, GoogleController],
  providers: [
    AuthService,
    UsersService,
    EmailLinkService,
    PhoneService,
    GoogleService,
    { provide: APP_GUARD, useClass: SessionGuard },
  ],
  exports: [AuthService],
})
export class AuthModule {}
