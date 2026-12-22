import { type ExecutionContext, NotFoundException } from '@nestjs/common';
import { describe, expect, test, vi } from 'vitest';
import { LedgerAccessGuard } from './ledger-access.guard.js';

const ledgerId = '6a1f2b9e-1c2d-4e5f-8a9b-0c1d2e3f4a5b';
const user = { id: 'u1', email: 'a@b.co', name: 'A' };

function ctx(req: Record<string, unknown>): ExecutionContext {
  return { switchToHttp: () => ({ getRequest: () => req }) } as unknown as ExecutionContext;
}

function guardWith(member: unknown) {
  const findUnique = vi.fn().mockResolvedValue(member);
  const prisma = { ledgerMember: { findUnique } };
  return { guard: new LedgerAccessGuard(prisma as never), findUnique };
}

describe('LedgerAccessGuard', () => {
  test('attaches the ledger for a member', async () => {
    const { guard, findUnique } = guardWith({ role: 'OWNER', ledger: { currencyCode: 'BDT' } });
    const req: Record<string, unknown> = { params: { ledgerId }, user };
    await expect(guard.canActivate(ctx(req))).resolves.toBe(true);
    expect(findUnique).toHaveBeenCalledWith(
      expect.objectContaining({ where: { ledgerId_userId: { ledgerId, userId: 'u1' } } }),
    );
    expect(req.ledger).toEqual({ id: ledgerId, role: 'OWNER', currencyCode: 'BDT' });
  });

  test('a non-member gets 404, as if the ledger did not exist', async () => {
    const { guard } = guardWith(null);
    await expect(guard.canActivate(ctx({ params: { ledgerId }, user }))).rejects.toBeInstanceOf(
      NotFoundException,
    );
  });

  test('a malformed ledger id is a 404 without touching the database', async () => {
    const { guard, findUnique } = guardWith(null);
    await expect(
      guard.canActivate(ctx({ params: { ledgerId: 'nope' }, user })),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect(findUnique).not.toHaveBeenCalled();
  });
});
