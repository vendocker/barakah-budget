import { type ExecutionContext, ForbiddenException, NotFoundException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { describe, expect, test, vi } from 'vitest';
import { LedgerAccessGuard } from './ledger-access.guard.js';
import type { RequestLedger } from './ledger-request.js';
import { LedgerWrite } from './ledger-write.decorator.js';

const ledgerId = '6a1f2b9e-1c2d-4e5f-8a9b-0c1d2e3f4a5b';
const user = { id: 'u1' };

class Routes {
  read() {}
  @LedgerWrite()
  write() {}
}
@LedgerWrite()
class WriteOnlyRoutes {
  save() {}
}

function ctx(
  req: Record<string, unknown>,
  handler: () => void = Routes.prototype.read,
  controller: unknown = Routes,
): ExecutionContext {
  return {
    getHandler: () => handler,
    getClass: () => controller,
    switchToHttp: () => ({ getRequest: () => req }),
  } as unknown as ExecutionContext;
}

function guardWith(ledger: RequestLedger | null) {
  const resolve = vi.fn().mockResolvedValue(ledger);
  return { guard: new LedgerAccessGuard(new Reflector(), { resolve } as never), resolve };
}

const ledger = (canWrite: boolean): RequestLedger => ({
  id: ledgerId,
  kind: 'household',
  householdId: 'h1',
  canWrite,
});

describe('LedgerAccessGuard', () => {
  test('a readable ledger passes a read route and is attached to the request', async () => {
    const { guard, resolve } = guardWith(ledger(false));
    const req: Record<string, unknown> = { method: 'GET', params: { ledgerId }, user };
    await expect(guard.canActivate(ctx(req))).resolves.toBe(true);
    expect(resolve).toHaveBeenCalledWith('u1', ledgerId);
    expect(req.ledger).toEqual(ledger(false));
  });

  test('a ledger the caller cannot read is a 404, as if it did not exist', async () => {
    const { guard } = guardWith(null);
    const denied = guard.canActivate(ctx({ params: { ledgerId }, user }, Routes.prototype.write));
    await expect(denied).rejects.toBeInstanceOf(NotFoundException);
  });

  test('a malformed ledger id is a 404 without touching the database', async () => {
    const { guard, resolve } = guardWith(null);
    await expect(
      guard.canActivate(ctx({ params: { ledgerId: 'nope' }, user })),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect(resolve).not.toHaveBeenCalled();
  });

  test.each([
    ['handler', Routes.prototype.write, Routes],
    ['controller', WriteOnlyRoutes.prototype.save, WriteOnlyRoutes],
  ])('a viewer gets 403 read_only when the %s writes', async (_where, handler, controller) => {
    const { guard } = guardWith(ledger(false));
    const denied = guard.canActivate(ctx({ params: { ledgerId }, user }, handler, controller));
    await expect(denied).rejects.toBeInstanceOf(ForbiddenException);
    await expect(denied).rejects.toMatchObject({ response: { code: 'read_only' } });
  });

  test.each(['POST', 'PUT', 'PATCH', 'DELETE'])(
    'a viewer gets 403 on %s even when the route forgot @LedgerWrite()',
    async (method) => {
      const { guard } = guardWith(ledger(false));
      const denied = guard.canActivate(ctx({ method, params: { ledgerId }, user }));
      await expect(denied).rejects.toMatchObject({ response: { code: 'read_only' } });
    },
  );

  test('a partner passes a write route', async () => {
    const { guard } = guardWith(ledger(true));
    await expect(
      guard.canActivate(ctx({ params: { ledgerId }, user }, Routes.prototype.write)),
    ).resolves.toBe(true);
  });
});
