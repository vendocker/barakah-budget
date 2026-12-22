import type { PrismaClient } from '../../src/generated/prisma/client.js';
import { BASE_CATEGORIES, BASE_CURRENCIES } from './data.js';

/** Reference data every environment needs. Upserts only, so it is safe to run repeatedly. */
export async function seedBase(prisma: PrismaClient): Promise<void> {
  for (const c of BASE_CURRENCIES) {
    await prisma.currency.upsert({ where: { code: c.code }, create: c, update: c });
  }
  for (const c of BASE_CATEGORIES) {
    await prisma.defaultCategory.upsert({ where: { slug: c.slug }, create: c, update: c });
  }
}
