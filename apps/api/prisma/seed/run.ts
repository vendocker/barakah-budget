import { existsSync } from 'node:fs';
import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '../../src/generated/prisma/client.js';
import { seedBase } from './base.js';
import { seedDemo } from './demo.js';

// Usage: node dist/prisma/seed/run.js base|demo   (or tsx prisma/seed/run.ts base|demo)
if (existsSync('.env')) process.loadEnvFile('.env');

const which = process.argv[2];
if (which !== 'base' && which !== 'demo') {
  console.error('Usage: run <base|demo>');
  process.exit(2);
}
const url = process.env.DATABASE_URL;
if (!url) {
  console.error('DATABASE_URL is not set');
  process.exit(1);
}

const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString: url }) });
try {
  if (which === 'base') await seedBase(prisma);
  else await seedDemo(prisma, process.env.APP_ENV);
  console.log(`Seed "${which}" done.`);
} catch (err) {
  console.error(err instanceof Error ? err.message : err);
  process.exitCode = 1;
} finally {
  await prisma.$disconnect();
}
