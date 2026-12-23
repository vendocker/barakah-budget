import { Module } from '@nestjs/common';
import { API_ENV } from '../config/config.module.js';
import type { ApiEnv } from '../config/env.schema.js';
import { ConsoleSms } from './console-sms.js';
import { SmsSender } from './sms-sender.js';
import { TwilioSms } from './twilio-sms.js';

@Module({
  providers: [
    {
      provide: SmsSender,
      inject: [API_ENV],
      // The env schema requires the three Twilio values with SMS_PROVIDER=twilio.
      useFactory: (env: ApiEnv): SmsSender =>
        env.SMS_PROVIDER === 'twilio'
          ? new TwilioSms({
              sid: env.TWILIO_ACCOUNT_SID as string,
              authToken: env.TWILIO_AUTH_TOKEN as string,
              from: env.TWILIO_FROM as string,
            })
          : new ConsoleSms(),
    },
  ],
  exports: [SmsSender],
})
export class SmsModule {}
