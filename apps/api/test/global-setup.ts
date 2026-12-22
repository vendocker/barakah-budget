import { execFileSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { PrismaPg } from '@prisma/adapter-pg';
import { seedBase } from '../prisma/seed/base.js';
import { PrismaClient } from '../src/generated/prisma/client.js';

/** Resets the e2e database (DATABASE_URL_TEST) and loads base reference data before the run. */
export default async function setup(): Promise<void> {
  if (existsSync('.env')) process.loadEnvFile('.env');
  const url = process.env.DATABASE_URL_TEST;
  if (!url) throw new Error('DATABASE_URL_TEST must be set for e2e tests');

  execFileSync('npx', ['--no', '--', 'prisma', 'migrate', 'reset', '--force'], {
    stdio: 'inherit',
    shell: process.platform === 'win32',
    env: { ...process.env, DATABASE_URL: url },
  });

  const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString: url }) });
  try {
    await seedBase(prisma);
  } finally {
    await prisma.$disconnect();
  }
}
