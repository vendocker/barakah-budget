import {
  type AuthUser,
  AuthUserSchema,
  type LoginRequest,
  type RegisterRequest,
} from '@barakah/shared';
import { ConflictException, Inject, Injectable } from '@nestjs/common';
import { API_ENV } from '../config/config.module.js';
import type { ApiEnv } from '../config/env.schema.js';
import { createPersonalLedger } from '../ledgers/personal-ledger.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { hashPassword, verifyPassword } from './password.js';
import { hashSessionToken, newSessionToken } from './session-token.js';

const DAY_MS = 24 * 60 * 60 * 1000;

export interface IssuedSession {
  user: AuthUser;
  /** Raw token for the cookie. Only its hash is stored. */
  token: string;
  maxAgeMs: number;
}

@Injectable()
export class AuthService {
  private dummyHash?: Promise<string>;

  constructor(
    @Inject(PrismaService) private readonly prisma: PrismaService,
    @Inject(API_ENV) private readonly env: ApiEnv,
  ) {}

  async register(input: RegisterRequest, userAgent?: string): Promise<IssuedSession> {
    const passwordHash = await hashPassword(input.password);
    let user: AuthUser;
    try {
      // User and their personal ledger are created together or not at all.
      user = await this.prisma.$transaction(async (tx) => {
        const created = await tx.user.create({
          data: {
            email: input.email,
            displayName: input.name,
            passwordHash,
            locale: input.locale,
          },
        });
        await createPersonalLedger(tx, created.id);
        return AuthUserSchema.parse(created);
      });
    } catch (e) {
      if ((e as { code?: string }).code === 'P2002') {
        throw new ConflictException('An account with this email already exists');
      }
      throw e;
    }
    return this.startSession(user, userAgent);
  }

  /** A new session for valid credentials; null otherwise (same timing for unknown emails). */
  async login(input: LoginRequest, userAgent?: string): Promise<IssuedSession | null> {
    const found = await this.prisma.user.findUnique({ where: { email: input.email } });
    if (!found) {
      await verifyPassword(await this.getDummyHash(), input.password);
      return null;
    }
    if (!(await verifyPassword(found.passwordHash, input.password))) return null;
    return this.startSession(AuthUserSchema.parse(found), userAgent);
  }

  async logout(token: string): Promise<void> {
    await this.prisma.session.deleteMany({ where: { id: hashSessionToken(token) } });
  }

  /** The user behind a live session token, or null. Expired sessions are deleted on sight. */
  async userForToken(token: string): Promise<AuthUser | null> {
    const id = hashSessionToken(token);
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

  private async startSession(user: AuthUser, userAgent?: string): Promise<IssuedSession> {
    const token = newSessionToken();
    const maxAgeMs = this.env.SESSION_TTL_DAYS * DAY_MS;
    await this.prisma.session.create({
      data: {
        id: hashSessionToken(token),
        userId: user.id,
        userAgent: userAgent?.slice(0, 512) ?? null,
        expiresAt: new Date(Date.now() + maxAgeMs),
      },
    });
    return { user, token, maxAgeMs };
  }

  private getDummyHash(): Promise<string> {
    this.dummyHash ??= hashPassword(newSessionToken());
    return this.dummyHash;
  }
}
