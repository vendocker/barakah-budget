import { type EmailLinkRequest, safeNext } from '@barakah/shared';
import { BadRequestException, HttpException, HttpStatus, Inject, Injectable } from '@nestjs/common';
import { API_ENV } from '../config/config.module.js';
import type { ApiEnv } from '../config/env.schema.js';
import type { User } from '../generated/prisma/client.js';
import { Mailer } from '../mail/mailer.service.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { signInEmail } from './emails.js';
import { hashToken, newToken } from './session-token.js';
import { UsersService } from './users.service.js';

const LINK_TTL_MS = 60 * 60 * 1000;
/**
 * Unused links one address can have, so that nobody can flood it with mail. Used ones do not count:
 * they reached the right person. Whoever is flooded can still sign in with a link that arrived.
 */
const MAX_UNUSED_LINKS = 5;

/** Sign-in by a link sent to the person's email address. */
@Injectable()
export class EmailLinkService {
  constructor(
    @Inject(PrismaService) private readonly prisma: PrismaService,
    @Inject(API_ENV) private readonly env: ApiEnv,
    @Inject(Mailer) private readonly mailer: Mailer,
    @Inject(UsersService) private readonly users: UsersService,
  ) {}

  /** Mails a link. Never looks the address up, so the answer cannot tell whether it has an account. */
  async send({ email, next, locale }: EmailLinkRequest): Promise<void> {
    const token = newToken();
    const id = hashToken(token);
    const now = Date.now();
    await this.prisma.loginToken.deleteMany({ where: { expiresAt: { lt: new Date(now) } } });
    await this.prisma.$transaction(async (tx) => {
      // One request per address at a time, so that several at once cannot get past the limit.
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtextextended(${email}, 0))`;
      const unused = await tx.loginToken.count({
        where: { email, usedAt: null, expiresAt: { gt: new Date(now) } },
      });
      if (unused >= MAX_UNUSED_LINKS) {
        throw new HttpException(
          { message: 'Too many unused links for this address', code: 'too_many_links' },
          HttpStatus.TOO_MANY_REQUESTS,
        );
      }
      await tx.loginToken.create({
        data: {
          id,
          email,
          nextPath: safeNext(next),
          locale,
          expiresAt: new Date(now + LINK_TTL_MS),
        },
      });
    });
    const link = `${this.env.APP_URL}/auth/callback?token=${token}`;
    try {
      await this.mailer.send({ to: email, ...signInEmail(locale, link) });
    } catch (err) {
      // Most likely nobody got this link, so it must not count. What went wrong with the mail
      // matters more than a failure to clean up: the link then counts until it expires.
      await this.prisma.loginToken.deleteMany({ where: { id } }).catch(() => undefined);
      throw err;
    }
  }

  /** The person behind a link and where they were going. A link works once, for an hour. */
  async verify(token: string): Promise<{ user: User; next: string }> {
    const id = hashToken(token);
    const now = new Date();
    // One statement, so that two uses at the same moment cannot both succeed.
    const { count } = await this.prisma.loginToken.updateMany({
      where: { id, usedAt: null, expiresAt: { gt: now } },
      data: { usedAt: now },
    });
    if (count !== 1) {
      throw new BadRequestException({
        message: 'This link no longer works. Ask for a new sign-in link.',
        code: 'link_invalid',
      });
    }
    const link = await this.prisma.loginToken.findUniqueOrThrow({ where: { id } });
    const user = await this.users.findOrCreateByEmail(
      link.email,
      undefined,
      link.locale === 'en' ? 'en' : 'bn',
    );
    return { user, next: link.nextPath };
  }
}
