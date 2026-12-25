import { type AuthUser, AuthUserSchema } from '@barakah/shared';
import { Inject, Injectable } from '@nestjs/common';
import { API_ENV } from '../config/config.module.js';
import type { ApiEnv } from '../config/env.schema.js';
import type { User } from '../generated/prisma/client.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { hashToken, newToken } from './session-token.js';

const DAY_MS = 24 * 60 * 60 * 1000;

export interface IssuedSession {
  user: AuthUser;
  /** Raw token for the cookie. Only its hash is stored. */
  token: string;
  maxAgeMs: number;
}

@Injectable()
export class AuthService {
  constructor(
    @Inject(PrismaService) private readonly prisma: PrismaService,
    @Inject(API_ENV) private readonly env: ApiEnv,
  ) {}

  async logout(token: string): Promise<void> {
    await this.prisma.session.deleteMany({ where: { id: hashToken(token) } });
  }

  /** The user behind a live session token, or null. Expired sessions are deleted on sight. */
  async userForToken(token: string): Promise<AuthUser | null> {
    const id = hashToken(token);
    const session = await this.prisma.session.findUnique({
      where: { id },
      select: { expiresAt: true, user: true },
    });
    if (!session) return null;
    if (session.expiresAt.getTime() <= Date.now()) {
      await this.prisma.session.deleteMany({ where: { id } });
      return null;
    }
    return AuthUserSchema.parse(session.user);
  }

  /** Signs a person in on this browser, whichever way they proved who they are. */
  async startSession(user: User, userAgent?: string): Promise<IssuedSession> {
    const token = newToken();
    const maxAgeMs = this.env.SESSION_TTL_DAYS * DAY_MS;
    // Most people never come back with an expired cookie, so nobody else would clear these away.
    await this.prisma.session.deleteMany({ where: { expiresAt: { lte: new Date() } } });
    await this.prisma.session.create({
      data: {
        id: hashToken(token),
        userId: user.id,
        userAgent: userAgent?.slice(0, 512) ?? null,
        expiresAt: new Date(Date.now() + maxAgeMs),
      },
    });
    return { user: AuthUserSchema.parse(user), token, maxAgeMs };
  }
}
