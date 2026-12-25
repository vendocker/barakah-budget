import {
  type AuthUser,
  type EmailLinkRequest,
  EmailLinkRequestSchema,
  type PhoneSendRequest,
  PhoneSendRequestSchema,
  type PhoneVerifyRequest,
  PhoneVerifyRequestSchema,
  safeNext,
  type SignInResponse,
  type VerifyEmailLinkRequest,
  VerifyEmailLinkRequestSchema,
} from '@barakah/shared';
import { Body, Controller, Get, HttpCode, Inject, Post, Req, Res, UseGuards } from '@nestjs/common';
import { ZodValidationPipe } from '../common/zod-validation.pipe.js';
import { API_ENV } from '../config/config.module.js';
import type { ApiEnv } from '../config/env.schema.js';
import type { User } from '../generated/prisma/client.js';
import type { AuthRequest, CookieResponse } from './auth-request.js';
import { AuthThrottlerGuard } from './auth-throttler.guard.js';
import { AuthService } from './auth.service.js';
import { readCookie, SESSION_COOKIE, sessionCookieOptions, setSessionCookie } from './cookies.js';
import { CurrentUser } from './current-user.decorator.js';
import { EmailLinkService } from './email-link.service.js';
import { PhoneModeGuard } from './phone-mode.guard.js';
import { PhoneService } from './phone.service.js';
import { Public } from './public.decorator.js';

@Controller('auth')
export class AuthController {
  constructor(
    @Inject(AuthService) private readonly auth: AuthService,
    @Inject(EmailLinkService) private readonly emailLinks: EmailLinkService,
    @Inject(PhoneService) private readonly phones: PhoneService,
    @Inject(API_ENV) private readonly env: ApiEnv,
  ) {}

  /** The same answer whether or not the address has an account. */
  @Public()
  @UseGuards(AuthThrottlerGuard)
  @Post('email-link')
  @HttpCode(204)
  async sendEmailLink(
    @Body(new ZodValidationPipe(EmailLinkRequestSchema)) body: EmailLinkRequest,
  ): Promise<void> {
    await this.emailLinks.send(body);
  }

  @Public()
  @UseGuards(AuthThrottlerGuard)
  @Post('email-link/verify')
  @HttpCode(200)
  async verifyEmailLink(
    @Body(new ZodValidationPipe(VerifyEmailLinkRequestSchema)) body: VerifyEmailLinkRequest,
    @Req() req: AuthRequest,
    @Res({ passthrough: true }) res: CookieResponse,
  ): Promise<SignInResponse> {
    const { user, next } = await this.emailLinks.verify(body.token);
    return { user: await this.signIn(user, req, res), next };
  }

  @Public()
  @UseGuards(PhoneModeGuard, AuthThrottlerGuard)
  @Post('phone/send')
  @HttpCode(204)
  async sendPhoneCode(
    @Body(new ZodValidationPipe(PhoneSendRequestSchema)) body: PhoneSendRequest,
  ): Promise<void> {
    await this.phones.send(body.phone);
  }

  @Public()
  @UseGuards(PhoneModeGuard, AuthThrottlerGuard)
  @Post('phone/verify')
  @HttpCode(200)
  async verifyPhoneCode(
    @Body(new ZodValidationPipe(PhoneVerifyRequestSchema)) body: PhoneVerifyRequest,
    @Req() req: AuthRequest,
    @Res({ passthrough: true }) res: CookieResponse,
  ): Promise<SignInResponse> {
    const user = await this.phones.verify(body.phone, body.code, body.locale);
    return { user: await this.signIn(user, req, res), next: safeNext(body.next) };
  }

  /** Public so a stale or expired cookie can always be cleared. */
  @Public()
  @Post('logout')
  @HttpCode(204)
  async logout(
    @Req() req: AuthRequest,
    @Res({ passthrough: true }) res: CookieResponse,
  ): Promise<void> {
    const token = readCookie(req.headers.cookie, SESSION_COOKIE);
    if (token) await this.auth.logout(token);
    const { maxAge: _ignored, ...options } = sessionCookieOptions(this.env.APP_ENV, 0);
    res.clearCookie(SESSION_COOKIE, options);
  }

  @Get('me')
  me(@CurrentUser() user: AuthUser): AuthUser {
    return user;
  }

  private async signIn(user: User, req: AuthRequest, res: CookieResponse): Promise<AuthUser> {
    const session = await this.auth.startSession(user, req.headers['user-agent']);
    setSessionCookie(res, this.env.APP_ENV, session);
    return session.user;
  }
}
