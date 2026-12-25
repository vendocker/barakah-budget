import { LocaleSchema, safeNext } from '@barakah/shared';
import { Controller, Get, Inject, Logger, Query, Req, Res, UseGuards } from '@nestjs/common';
import { API_ENV } from '../config/config.module.js';
import type { ApiEnv } from '../config/env.schema.js';
import type { AuthRequest, CookieResponse } from './auth-request.js';
import { AuthService } from './auth.service.js';
import { readCookie, sessionCookieOptions, setSessionCookie } from './cookies.js';
import { GoogleEnabledGuard } from './google-enabled.guard.js';
import { GoogleEmailTakenError, GoogleService } from './google.service.js';
import { openState, sealState } from './oauth-state.js';
import { Public } from './public.decorator.js';
import { newToken } from './session-token.js';

const STATE_COOKIE = 'barakah_oauth';
const STATE_TTL_MS = 10 * 60 * 1000;

/** The browser itself comes here, not our web app's code: every answer is a redirect. */
@Public()
@UseGuards(GoogleEnabledGuard)
@Controller('auth/google')
export class GoogleController {
  private readonly logger = new Logger(GoogleController.name);

  constructor(
    @Inject(GoogleService) private readonly google: GoogleService,
    @Inject(AuthService) private readonly auth: AuthService,
    @Inject(API_ENV) private readonly env: ApiEnv,
  ) {}

  @Get('start')
  start(
    @Query('next') next: unknown,
    @Query('locale') locale: unknown,
    @Res() res: CookieResponse,
  ): void {
    const state = newToken();
    const sealed = sealState(
      {
        state,
        next: safeNext(typeof next === 'string' && next.length <= 500 ? next : null),
        locale: LocaleSchema.catch('bn').parse(locale),
      },
      this.key,
      Date.now() + STATE_TTL_MS,
    );
    res.cookie(STATE_COOKIE, sealed, sessionCookieOptions(this.env.APP_ENV, STATE_TTL_MS));
    res.redirect(302, this.google.authorizeUrl(state));
  }

  @Get('callback')
  async callback(
    @Query('code') code: unknown,
    @Query('state') state: unknown,
    @Req() req: AuthRequest,
    @Res() res: CookieResponse,
  ): Promise<void> {
    const { maxAge: _ignored, ...options } = sessionCookieOptions(this.env.APP_ENV, 0);
    res.clearCookie(STATE_COOKIE, options);
    const started = openState(readCookie(req.headers.cookie, STATE_COOKIE), this.key);
    if (!started || started.state !== state) return this.fail(res);
    // No code: the person cancelled at Google.
    if (typeof code !== 'string' || !code) return this.fail(res, started.next);
    try {
      const user = await this.google.userForCode(code, started.locale);
      const session = await this.auth.startSession(user, req.headers['user-agent']);
      setSessionCookie(res, this.env.APP_ENV, session);
    } catch (e) {
      this.logger.warn(`Google sign-in failed: ${e instanceof Error ? e.message : String(e)}`);
      const reason = e instanceof GoogleEmailTakenError ? 'google_email' : 'google';
      return this.fail(res, started.next, reason);
    }
    res.redirect(302, `${this.env.APP_URL}${safeNext(started.next)}`);
  }

  /** Back to the sign-in page, still knowing where the person was going (an invite, say). */
  private fail(res: CookieResponse, next = '/', error = 'google'): void {
    const query = new URLSearchParams({ error, ...(next === '/' ? {} : { next }) });
    res.redirect(302, `${this.env.APP_URL}/signin?${query}`);
  }

  /** GoogleEnabledGuard has made sure that the secret is set. */
  private get key(): string {
    return this.env.GOOGLE_CLIENT_SECRET as string;
  }
}
