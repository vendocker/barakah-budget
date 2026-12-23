import { type EmailLinkRequest, safeNext } from '@barakah/shared';
import { BadRequestException, Inject, Injectable } from '@nestjs/common';
import { API_ENV } from '../config/config.module.js';
import type { ApiEnv } from '../config/env.schema.js';
import type { User } from '../generated/prisma/client.js';
import { Mailer } from '../mail/mailer.service.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { signInEmail } from './emails.js';
import { hashToken, newToken } from './session-token.js';
import { UsersService } from './users.service.js';

const LINK_TTL_MS = 60 * 60 * 1000;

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
    const now = Date.now();
    await this.prisma.loginToken.deleteMany({ where: { expiresAt: { lt: new Date(now) } } });
    await this.prisma.loginToken.create({
      data: {
        id: hashToken(token),
        email,
        nextPath: safeNext(next),
        locale,
        expiresAt: new Date(now + LINK_TTL_MS),
      },
    });
    const link = `${this.env.APP_URL}/auth/callback?token=${token}`;
    await this.mailer.send({ to: email, ...signInEmail(locale, link) });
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
