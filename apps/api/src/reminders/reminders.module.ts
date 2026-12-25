import { Module } from '@nestjs/common';
import { PushSubscriptionsController } from './push-subscriptions.controller.js';
import { ReminderSettingsController } from './reminder-settings.controller.js';

@Module({ controllers: [ReminderSettingsController, PushSubscriptionsController] })
export class RemindersModule {}
