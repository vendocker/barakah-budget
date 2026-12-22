import type { PrismaClient } from '../../src/generated/prisma/client.js';
import { DEMO_CATEGORIES } from './data.js';
import { assertDemoAllowed } from './guard.js';

/** Sample data for development and staging. Refuses to run anywhere else. */
export async function seedDemo(prisma: PrismaClient, appEnv: string | undefined): Promise<void> {
  assertDemoAllowed(appEnv);
  for (const c of DEMO_CATEGORIES) {
    await prisma.defaultCategory.upsert({ where: { slug: c.slug }, create: c, update: c });
  }
}
