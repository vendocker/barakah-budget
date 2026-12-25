import { setTimeout as sleep } from 'node:timers/promises';
import { Inject, Injectable, Logger } from '@nestjs/common';
import { Cron } from '@nestjs/schedule';
import { Clock } from '../common/clock.js';
import { fromDateOnly } from '../common/dates.js';
import { API_ENV } from '../config/config.module.js';
import type { ApiEnv } from '../config/env.schema.js';
import { Mailer } from '../mail/mailer.service.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { dueReminders } from './due-reminders.js';
import { PushSender } from './push-sender.js';
import { reminderEmail } from './reminder-email.js';
import {
  type ChannelResult,
  channelsFor,
  type DueRow,
  isGoneStatus,
  type Message,
  reminderMessage,
  shouldRelease,
  shouldSend,
} from './reminder-logic.js';

/** At most five mails at once and two a second: mail services refuse more. */
const GROUP_SIZE = 5;
const GROUP_PAUSE_MS = 2_500;
/** Longest wait for one mail or push. */
const SEND_LIMIT_MS = 10_000;

/** Reminds everyone who is due, once a day each (dev-taki's `send-reminders`). */
@Injectable()
export class RemindersJob {
  private readonly logger = new Logger(RemindersJob.name);
  private running = false;

  constructor(
    @Inject(PrismaService) private readonly prisma: PrismaService,
    @Inject(API_ENV) private readonly env: ApiEnv,
    @Inject(Mailer) private readonly mailer: Mailer,
    @Inject(PushSender) private readonly push: PushSender,
    @Inject(Clock) private readonly clock: Clock,
  ) {}

  @Cron('*/5 * * * *')
  async scheduled(): Promise<void> {
    // With many people a run takes longer than five minutes: a second one beside it would send faster
    // than the mail service allows. Whoever is due meanwhile is found by the next.
    if (this.env.APP_ENV === 'test' || this.running) return;
    this.running = true;
    try {
      await this.tick();
    } finally {
      this.running = false;
    }
  }

  async tick(now = this.clock.now()): Promise<void> {
    if (!this.env.REMINDERS_ENABLED) return;
    const due = await dueReminders(this.prisma, now);
    for (let i = 0; i < due.length; i += GROUP_SIZE) {
      if (i > 0) await sleep(GROUP_PAUSE_MS);
      await Promise.all(
        due.slice(i, i + GROUP_SIZE).map((row) =>
          // One person's failure never stops the others.
          this.remind(row).catch((e: unknown) => this.failed('reminder', e)),
        ),
      );
    }
  }

  /** Claims the person first, so that of several servers only one sends. */
  private async remind(row: DueRow): Promise<void> {
    const claim = { userId: row.userId, localDate: fromDateOnly(row.localDate) };
    const { count } = await this.prisma.reminderLog.createMany({
      data: [claim],
      skipDuplicates: true,
    });
    if (!shouldSend(count === 1)) return;

    const message = reminderMessage(row.locale, row.loggedRecently);
    const channels = channelsFor({ ...row, wantPush: row.wantPush && this.canPush });
    const results = await Promise.all(
      channels.map(async (channel): Promise<ChannelResult> => ({
        channel,
        ok: await (
          channel === 'email' ? this.sendEmail(row, message) : this.sendPush(row.userId, message)
        ).catch((e: unknown) => {
          this.failed(channel, e);
          return false;
        }),
      })),
    );
    if (shouldRelease(results)) await this.prisma.reminderLog.deleteMany({ where: claim });
  }

  private get canPush(): boolean {
    return this.env.VAPID_PUBLIC_KEY !== undefined;
  }

  private async sendEmail(row: DueRow, message: Message): Promise<boolean> {
    const mail = reminderEmail(row.locale, message, this.env.APP_URL);
    return withinLimit(this.mailer.send({ to: row.email as string, ...mail }).then(() => true));
  }

  /** True when at least one of the person's browsers may have got it. */
  private async sendPush(userId: string, message: Message): Promise<boolean> {
    const subscriptions = await this.prisma.pushSubscription.findMany({ where: { userId } });
    const delivered = await Promise.all(
      subscriptions.map(async (sub) => {
        const sent = this.push.send(sub, { ...message, url: '/' }).then(async (res) => {
          if (isGoneStatus(res.status)) {
            // Unless the browser subscribed again meanwhile, perhaps for someone else.
            const { id, auth } = sub;
            await this.prisma.pushSubscription.deleteMany({ where: { id, userId, auth } });
          } else if (!res.ok) {
            this.logger.warn(`push refused: ${res.status ?? 'no answer'}`);
          }
          return res.ok;
        });
        return withinLimit(sent);
      }),
    );
    return delivered.some(Boolean);
  }

  /** Without the message: it can name the person's address. */
  private failed(what: string, error: unknown): void {
    const { code, name } = (error ?? {}) as { code?: string; name?: string };
    this.logger.warn(`${what} failed: ${code ?? name ?? 'unknown'}`);
  }
}

/**
 * What a send answers, but true when it takes too long: it may arrive all the same, and no reminder
 * is better than two.
 */
async function withinLimit(sent: Promise<boolean>): Promise<boolean> {
  const stop = new AbortController();
  try {
    return await Promise.race([sent, sleep(SEND_LIMIT_MS, true, { signal: stop.signal })]);
  } finally {
    stop.abort();
  }
}
