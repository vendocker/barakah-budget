import { createHash, randomInt, timingSafeEqual } from 'node:crypto';
import { type AuthUser, toE164Bangladesh } from '@barakah/shared';
import { BadRequestException, HttpException, HttpStatus, Inject, Injectable } from '@nestjs/common';
import type { User } from '../generated/prisma/client.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { SmsSender } from '../sms/sms-sender.js';
import { UsersService } from './users.service.js';

const CODE_TTL_MS = 10 * 60 * 1000;
const MAX_ATTEMPTS = 5;
/** Per number while a code would live: every code costs money and allows five more guesses. */
const MAX_CODES = 5;

const hashCode = (phone: string, code: string) =>
  createHash('sha256').update(`${phone}:${code}`).digest();

/** The number in E.164, typed the local way or already converted by the form. */
function parsePhone(input: string): string {
  const phone = /^\+8801[3-9]\d{8}$/.test(input) ? input : toE164Bangladesh(input);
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

/** Sign-in by a six-digit code sent as an SMS. */
@Injectable()
export class PhoneService {
  constructor(
    @Inject(PrismaService) private readonly prisma: PrismaService,
    @Inject(SmsSender) private readonly sms: SmsSender,
    @Inject(UsersService) private readonly users: UsersService,
  ) {}

  /** Sends a new code, which replaces any earlier one. */
  async send(input: string): Promise<void> {
    const phone = parsePhone(input);
    const now = new Date();
    await this.prisma.phoneCode.deleteMany({ where: { expiresAt: { lt: now } } });
    // Codes that were replaced or used stay until they expire, so this counts the last 10 minutes.
    if ((await this.prisma.phoneCode.count({ where: { phone } })) >= MAX_CODES) {
      throw new HttpException(
        { message: 'Too many codes for this number', code: 'too_many_codes' },
        HttpStatus.TOO_MANY_REQUESTS,
      );
    }
    const code = String(randomInt(1_000_000)).padStart(6, '0');
    await this.prisma.$transaction([
      this.prisma.phoneCode.updateMany({
        where: { phone, consumedAt: null },
        data: { consumedAt: now },
      }),
      this.prisma.phoneCode.create({
        data: {
          phone,
          codeHash: hashCode(phone, code).toString('hex'),
          expiresAt: new Date(now.getTime() + CODE_TTL_MS),
        },
      }),
    ]);
    await this.sms.send(phone, `বারাকাহ বাজেট কোড: ${code}`);
  }

  /** The person with this number, if the code is right. A code works once and dies after 5 guesses. */
  async verify(input: string, code: string, locale?: AuthUser['locale']): Promise<User> {
    const phone = parsePhone(input);
    const now = new Date();
    const live = await this.prisma.phoneCode.findFirst({
      where: { phone, consumedAt: null, expiresAt: { gt: now } },
      orderBy: { expiresAt: 'desc' },
    });
    if (!live) throw codeInvalid();
    // Counted before comparing, so that guesses at the same moment cannot get past the limit.
    const attempt = await this.prisma.phoneCode.updateMany({
      where: { id: live.id, consumedAt: null, attempts: { lt: MAX_ATTEMPTS } },
      data: { attempts: { increment: 1 } },
    });
    if (attempt.count !== 1) throw codeInvalid();
    if (!timingSafeEqual(hashCode(phone, code), Buffer.from(live.codeHash, 'hex'))) {
      throw codeInvalid();
    }
    const used = await this.prisma.phoneCode.updateMany({
      where: { id: live.id, consumedAt: null },
      data: { consumedAt: now },
    });
    if (used.count !== 1) throw codeInvalid();
    return this.users.findOrCreateByPhone(phone, locale);
  }
}
