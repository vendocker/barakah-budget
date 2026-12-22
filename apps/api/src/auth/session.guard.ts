import type { AuthUser } from '@barakah/shared';
import {
  type CanActivate,
  type ExecutionContext,
  Inject,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { AuthRequest } from './auth-request.js';
import { AuthService } from './auth.service.js';
import { readCookie, SESSION_COOKIE } from './cookies.js';
import { IS_PUBLIC } from './public.decorator.js';

/** Global guard: every route needs a valid session unless marked @Public(). */
@Injectable()
export class SessionGuard implements CanActivate {
  constructor(
    @Inject(Reflector) private readonly reflector: Reflector,
    @Inject(AuthService)
    private readonly auth: { userForToken(token: string): Promise<AuthUser | null> },
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (isPublic) return true;

    const req = context.switchToHttp().getRequest<AuthRequest>();
    const token = readCookie(req.headers.cookie, SESSION_COOKIE);
    const user = token ? await this.auth.userForToken(token) : null;
    if (!user) throw new UnauthorizedException();
    req.user = user;
    return true;
  }
}
