import { AppEnvSchema, parseEnv } from '@barakah/shared';
import { z } from 'zod';

export const WebEnvSchema = z.object({
  APP_ENV: AppEnvSchema,
  PORT: z.coerce.number().int().positive().default(3000),
  /** Server-to-API base URL, e.g. http://api:4000/api inside Docker. */
  API_INTERNAL_URL: z.url(),
  /** Browser-to-API base URL, e.g. https://example.com/api. */
  API_PUBLIC_URL: z.url(),
});
export type WebEnv = z.infer<typeof WebEnvSchema>;

/** Read at request time (never at build time) so one image serves every environment. */
export function loadWebEnv(source: Record<string, string | undefined> = process.env): WebEnv {
  return parseEnv(WebEnvSchema, source);
}
