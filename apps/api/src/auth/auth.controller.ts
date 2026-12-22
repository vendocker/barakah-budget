import {
  type AuthUser,
  type LoginRequest,
  LoginRequestSchema,
  type RegisterRequest,
  RegisterRequestSchema,
} from '@barakah/shared';
import {
  Body,
  Controller,
  Get,
  HttpCode,
  Inject,
  Post,
  Req,
  Res,
  UnauthorizedException,
  UseGuards,
} from '@nestjs/common';
import { ThrottlerGuard } from '@nestjs/throttler';
import { ZodValidationPipe } from '../common/zod-validation.pipe.js';
import { API_ENV } from '../config/config.module.js';
import type { ApiEnv } from '../config/env.schema.js';
import type { AuthRequest, CookieResponse } from './auth-request.js';
import { AuthService, type IssuedSession } from './auth.service.js';
import { readCookie, SESSION_COOKIE, sessionCookieOptions } from './cookies.js';
import { CurrentUser } from './current-user.decorator.js';
import { Public } from './public.decorator.js';

@Controller('auth')
export class AuthController {
  constructor(
    @Inject(AuthService) private readonly auth: AuthService,
    @Inject(API_ENV) private readonly env: ApiEnv,
  ) {}

  @Public()
  @UseGuards(ThrottlerGuard)
  @Post('register')
  @HttpCode(201)
  async register(
    @Body(new ZodValidationPipe(RegisterRequestSchema)) body: RegisterRequest,
    @Req() req: AuthRequest,
    @Res({ passthrough: true }) res: CookieResponse,
  ): Promise<AuthUser> {
    return this.setSession(res, await this.auth.register(body, req.headers['user-agent']));
  }

  @Public()
  @UseGuards(ThrottlerGuard)
  @Post('login')
  @HttpCode(200)
  async login(
    @Body(new ZodValidationPipe(LoginRequestSchema)) body: LoginRequest,
    @Req() req: AuthRequest,
    @Res({ passthrough: true }) res: CookieResponse,
  ): Promise<AuthUser> {
    const session = await this.auth.login(body, req.headers['user-agent']);
    if (!session) throw new UnauthorizedException('Invalid email or password');
    return this.setSession(res, session);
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

  private setSession(res: CookieResponse, session: IssuedSession): AuthUser {
    res.cookie(
      SESSION_COOKIE,
      session.token,
      sessionCookieOptions(this.env.APP_ENV, session.maxAgeMs),
    );
    return session.user;
  }
}
