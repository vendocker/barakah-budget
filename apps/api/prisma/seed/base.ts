import type { PrismaClient } from '../../src/generated/prisma/client.js';

/**
 * Reference data every environment needs. There is none at the moment; deploys and the e2e setup
 * still call this after every migration, so later data goes here (upserts only: it runs repeatedly).
 */
export async function seedBase(_prisma: PrismaClient): Promise<void> {}
