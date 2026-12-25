import { randomUUID } from 'node:crypto';
import { PrismaPg } from '@prisma/adapter-pg';
import { afterAll, expect, test } from 'vitest';
import { seedBase } from '../prisma/seed/base.js';
import { DEMO_HOUSEHOLD } from '../prisma/seed/data.js';
import { seedDemo } from '../prisma/seed/demo.js';
import { PrismaClient } from '../src/generated/prisma/client.js';
import { HouseholdsService } from '../src/households/households.service.js';
import type { PrismaService } from '../src/prisma/prisma.service.js';

const prisma = new PrismaClient({
  adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL_TEST! }),
});

afterAll(async () => {
  await prisma.$disconnect();
});

test('seedBase is idempotent', async () => {
  await seedBase(prisma);
  await seedBase(prisma);
});

test('seedBase gives sectors to a ledger that the previous version made without them', async () => {
  const ledger = () =>
    prisma.ledger.create({
      data: {
        kind: 'PERSONAL',
        owner: { create: { email: `b-${randomUUID()}@example.com`, displayName: 'B' } },
      },
    });
  const [without, renamed] = [await ledger(), await ledger()];
  await prisma.savingsSector.create({
    data: { ledgerId: renamed.id, name: 'Mine', kind: 'UNALLOCATED' },
  });
  await seedBase(prisma);
  await seedBase(prisma);
  const count = (ledgerId: string) => prisma.savingsSector.count({ where: { ledgerId } });
  expect(await count(without.id)).toBe(5);
  expect(await count(renamed.id)).toBe(1);
});

test('seedDemo creates the demo household once, however often it runs', async () => {
  await seedDemo(prisma, 'test');
  await seedDemo(prisma, 'test');

  const households = await prisma.household.findMany({
    where: { name: DEMO_HOUSEHOLD.name },
    include: {
      owner: true,
      ledger: { include: { sectors: true } },
      members: { include: { user: true } },
    },
  });
  expect(households).toHaveLength(1);
  const [home] = households;
  expect(home?.owner.email).toBe('demo@example.com');
  expect(home?.ledger?.kind).toBe('HOUSEHOLD');
  expect(home?.ledger?.sectors).toHaveLength(5);
  expect(Object.fromEntries(home!.members.map((m) => [m.user.email, m.role]))).toEqual({
    'demo@example.com': 'PARTNER',
    'partner@example.com': 'PARTNER',
    'viewer@example.com': 'VIEWER',
  });

  const users = await prisma.user.findMany({
    where: { id: { in: home!.members.map((m) => m.userId) } },
    include: { personalLedger: { include: { sectors: true } } },
  });
  expect(users.map((u) => u.personalLedger?.kind)).toEqual(['PERSONAL', 'PERSONAL', 'PERSONAL']);
  expect(users.map((u) => u.personalLedger?.sectors.length)).toEqual([5, 5, 5]);
});

test('seedDemo survives the demo user leaving the household, and brings them back', async () => {
  await seedDemo(prisma, 'test');
  const { id } = await prisma.household.findFirstOrThrow({ where: { name: DEMO_HOUSEHOLD.name } });
  const demo = await prisma.user.findUniqueOrThrow({ where: { email: 'demo@example.com' } });
  await new HouseholdsService(prisma as PrismaService).leave(demo.id, id, false);

  await seedDemo(prisma, 'test');
  const households = await prisma.household.findMany({
    where: { name: DEMO_HOUSEHOLD.name },
    include: { members: true },
  });
  expect(households).toHaveLength(1);
  expect(households[0]).toMatchObject({ id, ownerId: demo.id });
  expect(households[0]?.members).toHaveLength(3);
});

test('seedDemo leaves a demo user alone who now runs another household', async () => {
  await seedDemo(prisma, 'test');
  const { id } = await prisma.household.findFirstOrThrow({ where: { name: DEMO_HOUSEHOLD.name } });
  const demo = await prisma.user.findUniqueOrThrow({ where: { email: 'demo@example.com' } });
  const households = new HouseholdsService(prisma as PrismaService);
  await households.leave(demo.id, id, false);
  const own = await households.create(demo.id, 'Own');

  await seedDemo(prisma, 'test');
  const memberships = await prisma.householdMember.findMany({ where: { userId: demo.id } });
  expect(memberships.map((m) => m.householdId)).toEqual([own.householdId]);

  // Back to the usual demo household for whoever runs next.
  await households.leave(demo.id, own.householdId, true);
  await seedDemo(prisma, 'test');
  expect(await prisma.household.findUnique({ where: { id } })).toMatchObject({ ownerId: demo.id });
});

test('seedDemo refuses to run in production', async () => {
  await expect(seedDemo(prisma, 'production')).rejects.toThrow();
});
