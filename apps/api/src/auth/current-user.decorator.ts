import type { AuthUser } from '@barakah/shared';
import { createParamDecorator, type ExecutionContext } from '@nestjs/common';
import type { AuthRequest } from './auth-request.js';

/** The signed-in user (set by SessionGuard). */
export const CurrentUser = createParamDecorator(
  (_data: unknown, ctx: ExecutionContext): AuthUser =>
    ctx.switchToHttp().getRequest<AuthRequest>().user as AuthUser,
);
