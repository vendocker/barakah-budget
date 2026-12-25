import { Module } from '@nestjs/common';
import { ScheduleModule } from '@nestjs/schedule';
import { Clock } from '../common/clock.js';
import { MailModule } from '../mail/mail.module.js';
import { PushSender, WebPushSender } from './push-sender.js';
import { PushSubscriptionsController } from './push-subscriptions.controller.js';
import { ReminderSettingsController } from './reminder-settings.controller.js';
import { RemindersJob } from './reminders.job.js';

@Module({
  imports: [ScheduleModule.forRoot(), MailModule],
  controllers: [ReminderSettingsController, PushSubscriptionsController],
  providers: [RemindersJob, Clock, { provide: PushSender, useClass: WebPushSender }],
})
export class RemindersModule {}
