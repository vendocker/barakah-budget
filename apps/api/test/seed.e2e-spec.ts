import { PrismaPg } from '@prisma/adapter-pg';
import { afterAll, expect, test } from 'vitest';
import { seedBase } from '../prisma/seed/base.js';
import { DEMO_HOUSEHOLD, DEMO_PASSWORD } from '../prisma/seed/data.js';
import { seedDemo } from '../prisma/seed/demo.js';
import { verifyPassword } from '../src/auth/password.js';
import { PrismaClient } from '../src/generated/prisma/client.js';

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

test('seedDemo creates the demo household once, however often it runs', async () => {
  await seedDemo(prisma, 'test');
  await seedDemo(prisma, 'test');

  const households = await prisma.household.findMany({
    where: { name: DEMO_HOUSEHOLD.name },
    include: { owner: true, ledger: true, members: { include: { user: true } } },
  });
  expect(households).toHaveLength(1);
  const [home] = households;
  expect(home?.owner.email).toBe('demo@example.com');
  expect(home?.ledger?.kind).toBe('HOUSEHOLD');
  expect(Object.fromEntries(home!.members.map((m) => [m.user.email, m.role]))).toEqual({
    'demo@example.com': 'PARTNER',
    'partner@example.com': 'PARTNER',
    'viewer@example.com': 'VIEWER',
  });

  const users = await prisma.user.findMany({
    where: { email: { in: home!.members.map((m) => m.user.email) } },
    include: { personalLedger: true },
  });
  expect(users.map((u) => u.personalLedger?.kind)).toEqual(['PERSONAL', 'PERSONAL', 'PERSONAL']);
  expect(await verifyPassword(users[0]!.passwordHash, DEMO_PASSWORD)).toBe(true);
});

test('seedDemo refuses to run in production', async () => {
  await expect(seedDemo(prisma, 'production')).rejects.toThrow();
});
