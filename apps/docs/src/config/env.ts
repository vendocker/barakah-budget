import { z } from 'zod';

export const DocsEnvSchema = z.object({
  APP_ENV: z.enum(['development', 'staging', 'production', 'test']).default('development'),
  PORT: z.coerce.number().int().positive().default(3002),
  SITE_URL: z.string().url(),
  APP_URL: z.string().url(),
});

export type DocsEnv = z.infer<typeof DocsEnvSchema>;

export function loadDocsEnv(env: Record<string, string | undefined> = process.env): DocsEnv {
  return DocsEnvSchema.parse(env);
}
