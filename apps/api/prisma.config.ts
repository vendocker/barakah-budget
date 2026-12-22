import { existsSync } from 'node:fs';
import { defineConfig } from 'prisma/config';

if (existsSync('.env')) process.loadEnvFile('.env');

export default defineConfig({
  schema: 'prisma/schema.prisma',
  migrations: { path: 'prisma/migrations' },
  datasource: {
    // Placeholder lets `prisma generate` run without a database configured.
    url: process.env.DATABASE_URL ?? 'postgresql://placeholder@localhost:5432/placeholder',
    // Used by the CI drift check (`db:check-drift`).
    shadowDatabaseUrl: process.env.SHADOW_DATABASE_URL,
  },
});
