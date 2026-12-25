import {
  type AuthUser,
  type PushConfig,
  type PushSubscriptionRequest,
  PushSubscriptionRequestSchema,
  type RemovePushSubscriptionRequest,
  RemovePushSubscriptionRequestSchema,
} from '@barakah/shared';
import { Body, Controller, Delete, Get, HttpCode, Inject, Post } from '@nestjs/common';
import { CurrentUser } from '../auth/current-user.decorator.js';
import { Public } from '../auth/public.decorator.js';
import { ZodValidationPipe } from '../common/zod-validation.pipe.js';
import { API_ENV } from '../config/config.module.js';
import type { ApiEnv } from '../config/env.schema.js';
import { PrismaService } from '../prisma/prisma.service.js';

/** Browsers one person is reminded in; more than anyone has. Each is a request at every reminder. */
const MAX_BROWSERS = 20;

@Controller()
export class PushSubscriptionsController {
  constructor(
    @Inject(PrismaService) private readonly prisma: PrismaService,
    @Inject(API_ENV) private readonly env: ApiEnv,
  ) {}

  /** What a browser needs to subscribe. */
  @Public()
  @Get('config/push')
  config(): PushConfig {
    return { vapidPublicKey: this.env.VAPID_PUBLIC_KEY ?? null };
  }

  /** An endpoint is one browser, so it moves to whoever subscribes there last. */
  @Post('me/push-subscriptions')
  @HttpCode(204)
  async save(
    @CurrentUser() user: AuthUser,
    @Body(new ZodValidationPipe(PushSubscriptionRequestSchema))
    { endpoint, keys }: PushSubscriptionRequest,
  ): Promise<void> {
    const { p256dh, auth } = keys;
    const row = { userId: user.id, p256dh, auth };
    await this.prisma.pushSubscription.upsert({
      where: { endpoint },
      create: { endpoint, ...row },
      update: row,
    });
    const surplus = await this.prisma.pushSubscription.findMany({
      where: { userId: user.id },
      orderBy: { updatedAt: 'desc' },
      skip: MAX_BROWSERS,
      select: { id: true },
    });
    if (surplus.length > 0) {
      await this.prisma.pushSubscription.deleteMany({
        where: { id: { in: surplus.map(({ id }) => id) }, userId: user.id },
      });
    }
  }

  @Delete('me/push-subscriptions')
  @HttpCode(204)
  async remove(
    @CurrentUser() user: AuthUser,
    @Body(new ZodValidationPipe(RemovePushSubscriptionRequestSchema))
    { endpoint }: RemovePushSubscriptionRequest,
  ): Promise<void> {
    await this.prisma.pushSubscription.deleteMany({ where: { endpoint, userId: user.id } });
  }
}
