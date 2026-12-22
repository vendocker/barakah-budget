import { PrismaPg } from '@prisma/adapter-pg';
import { afterAll, expect, test } from 'vitest';
import { BASE_CATEGORIES, BASE_CURRENCIES } from '../prisma/seed/data.js';
import { seedBase } from '../prisma/seed/base.js';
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
  expect(await prisma.currency.count()).toBe(BASE_CURRENCIES.length);
  expect(await prisma.defaultCategory.count()).toBe(BASE_CATEGORIES.length);
});
