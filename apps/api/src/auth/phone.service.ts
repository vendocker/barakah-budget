import { createHash, randomInt, timingSafeEqual } from 'node:crypto';
import { type AuthUser, toE164Bangladesh } from '@barakah/shared';
import {
  BadRequestException,
  HttpException,
  HttpStatus,
  Inject,
  Injectable,
  Logger,
} from '@nestjs/common';
import { API_ENV } from '../config/config.module.js';
import type { ApiEnv } from '../config/env.schema.js';
import type { User } from '../generated/prisma/client.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { SmsSender } from '../sms/sms-sender.js';
import { DAY_MS } from './auth-throttler.guard.js';
import { UsersService } from './users.service.js';

const CODE_TTL_MS = 10 * 60 * 1000;
/** Before another code can be asked for: the first one is most likely still on its way. */
const RESEND_AFTER_MS = 60 * 1000;
const MAX_ATTEMPTS = 5;
/** Per number while a code would live: every code costs money and allows five more guesses. */
const MAX_CODES = 5;

const hashCode = (phone: string, code: string) =>
  createHash('sha256').update(`${phone}:${code}`).digest();

/** The number in E.164, however it was typed. */
function parsePhone(input: string): string {
  const phone = toE164Bangladesh(input);
  if (!phone) {
    throw new BadRequestException({
      message: 'Enter a valid Bangladeshi mobile number',
      code: 'invalid_phone',
    });
  }
  return phone;
}

const codeInvalid = () =>
  new BadRequestException({ message: 'That code did not match', code: 'code_invalid' });

const refuse = (status: HttpStatus, code: string, message: string) =>
  new HttpException({ message, code }, status);

/** Sign-in by a six-digit code sent as an SMS. */
@Injectable()
export class PhoneService {
  private readonly logger = new Logger(PhoneService.name);

  constructor(
    @Inject(PrismaService) private readonly prisma: PrismaService,
    @Inject(API_ENV) private readonly env: ApiEnv,
    @Inject(SmsSender) private readonly sms: SmsSender,
    @Inject(UsersService) private readonly users: UsersService,
  ) {}

  /** Sends a code. Earlier ones keep working, because an SMS can arrive late. */
  async send(input: string): Promise<void> {
    const phone = parsePhone(input);
    const code = String(randomInt(1_000_000)).padStart(6, '0');
    const id = await this.prisma.$transaction(async (tx) => {
      // One request at a time, so that several at once cannot get past a limit.
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtextextended('phone_code', 0))`;
      const now = Date.now();
      // Codes stay for a day, used or not, to know how many were sent.
      await tx.phoneCode.deleteMany({
        where: { expiresAt: { lt: new Date(now + CODE_TTL_MS - DAY_MS) } },
      });
      const recent = await tx.phoneCode.findMany({
        where: { phone, expiresAt: { gt: new Date(now) } },
        select: { expiresAt: true, consumedAt: true, attempts: true },
      });
      const justSent = now + CODE_TTL_MS - RESEND_AFTER_MS;
      const works = (c: (typeof recent)[number]) => !c.consumedAt && c.attempts < MAX_ATTEMPTS;
      if (recent.some((c) => works(c) && c.expiresAt.getTime() > justSent)) {
        throw refuse(
          HttpStatus.TOO_MANY_REQUESTS,
          'code_just_sent',
          'A code was just sent to this number',
        );
      }
      if (recent.length >= MAX_CODES) {
        throw refuse(
          HttpStatus.TOO_MANY_REQUESTS,
          'too_many_codes',
          'Too many codes for this number',
        );
      }
      if ((await tx.phoneCode.count()) >= this.env.SMS_DAILY_LIMIT) {
        this.logger.warn(`No code sent: SMS_DAILY_LIMIT (${this.env.SMS_DAILY_LIMIT}) is reached`);
        throw refuse(
          HttpStatus.SERVICE_UNAVAILABLE,
          'sms_limit_reached',
          'No more codes can be sent today',
        );
      }
      const created = await tx.phoneCode.create({
        data: {
          phone,
          codeHash: hashCode(phone, code).toString('hex'),
          expiresAt: new Date(now + CODE_TTL_MS),
        },
      });
      return created.id;
    });
    try {
      await this.sms.send(phone, `বারাকাহ বাজেট কোড: ${code}`);
    } catch (err) {
      // Nobody got this code, so it must not count, unless the provider was only slow to answer:
      // then the SMS may still come. What went wrong with it matters more than a failure to
      // clean up.
      if ((err as Error).name !== 'TimeoutError') {
        await this.prisma.phoneCode.deleteMany({ where: { id } }).catch(() => undefined);
      }
      throw err;
    }
  }

  /**
   * The person with this number, if the code is right. A guess counts against every code that is
   * out, and each dies after 5.
   */
  async verify(input: string, code: string, locale?: AuthUser['locale']): Promise<User> {
    const phone = parsePhone(input);
    const now = new Date();
    // Counted before comparing, so that guesses at the same moment cannot get past the limit.
    const live = await this.prisma.phoneCode.updateManyAndReturn({
      where: { phone, consumedAt: null, expiresAt: { gt: now }, attempts: { lt: MAX_ATTEMPTS } },
      data: { attempts: { increment: 1 } },
    });
    const guess = hashCode(phone, code);
    const right = live.find((c) => timingSafeEqual(guess, Buffer.from(c.codeHash, 'hex')));
    if (!right) throw codeInvalid();
    const used = await this.prisma.phoneCode.updateMany({
      where: { id: right.id, consumedAt: null },
      data: { consumedAt: now },
    });
    if (used.count !== 1) throw codeInvalid();
    // Nobody needs the other ones any more.
    await this.prisma.phoneCode.updateMany({
      where: { phone, consumedAt: null },
      data: { consumedAt: now },
    });
    return this.users.findOrCreateByPhone(phone, locale);
  }
}
