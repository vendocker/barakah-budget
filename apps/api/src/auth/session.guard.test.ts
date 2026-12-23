import type { AuthUser } from '@barakah/shared';
import { type ExecutionContext, UnauthorizedException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { describe, expect, test, vi } from 'vitest';
import { SESSION_COOKIE } from './cookies.js';
import { SessionGuard } from './session.guard.js';

const user: AuthUser = {
  id: '6a1f2b9e-1c2d-4e5f-8a9b-0c1d2e3f4a5b',
  email: 'a@b.co',
  displayName: 'A',
  locale: 'bn',
  timezone: 'Asia/Dhaka',
};

function ctx(req: Record<string, unknown>): ExecutionContext {
  return {
    getHandler: () => () => undefined,
    getClass: () => class {},
    switchToHttp: () => ({ getRequest: () => req }),
  } as unknown as ExecutionContext;
}

function guard(isPublic: boolean, found: AuthUser | null) {
  const reflector = {
    getAllAndOverride: vi.fn().mockReturnValue(isPublic),
  } as unknown as Reflector;
  const auth = { userForToken: vi.fn().mockResolvedValue(found) };
  return { g: new SessionGuard(reflector, auth), auth };
}

describe('SessionGuard', () => {
  test('lets public routes through without looking up a session', async () => {
    const { g, auth } = guard(true, null);
    await expect(g.canActivate(ctx({ headers: {} }))).resolves.toBe(true);
    expect(auth.userForToken).not.toHaveBeenCalled();
  });

  test('rejects a request without a session cookie', async () => {
    const { g, auth } = guard(false, user);
    await expect(g.canActivate(ctx({ headers: {} }))).rejects.toBeInstanceOf(UnauthorizedException);
    expect(auth.userForToken).not.toHaveBeenCalled();
  });

  test('rejects an unknown or expired session', async () => {
    const { g } = guard(false, null);
    const req = { headers: { cookie: `${SESSION_COOKIE}=tok` } };
    await expect(g.canActivate(ctx(req))).rejects.toBeInstanceOf(UnauthorizedException);
  });

  test('attaches the user for a valid session', async () => {
    const { g, auth } = guard(false, user);
    const req: Record<string, unknown> = { headers: { cookie: `${SESSION_COOKIE}=tok` } };
    await expect(g.canActivate(ctx(req))).resolves.toBe(true);
    expect(auth.userForToken).toHaveBeenCalledWith('tok');
    expect(req.user).toEqual(user);
  });
});
