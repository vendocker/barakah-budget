import { AppEnvSchema, CookieDomainSchema, parseEnv } from '@barakah/shared';
import { z } from 'zod';

export const WebEnvSchema = z.object({
  APP_ENV: AppEnvSchema,
  PORT: z.coerce.number().int().positive().default(3000),
  /** Server-to-API base URL, e.g. http://api:4000/api inside Docker. */
  API_INTERNAL_URL: z.url(),
  /** Browser-to-API base URL, e.g. https://example.com/api. */
  API_PUBLIC_URL: z.url(),
  /** The same values as on the API: they decide what the sign-in page offers. */
  AUTH_MODE: z.enum(['email', 'phone']).default('email'),
  GOOGLE_CLIENT_ID: z.string().optional(),
  COOKIE_DOMAIN: CookieDomainSchema,
  /** Off unless asked for: a scholar reviews the citations first (docs/islamic-principles.md). */
  RELIGIOUS_CONTENT_ENABLED: z
    .enum(['true', 'false'])
    .default('false')
    .transform((value) => value === 'true'),
});
export type WebEnv = z.infer<typeof WebEnvSchema>;

/** Read at request time (never at build time) so one image serves every environment. */
export function loadWebEnv(source: Record<string, string | undefined> = process.env): WebEnv {
  // Compose passes a variable nobody set as an empty string.
  const set = Object.fromEntries(Object.entries(source).filter(([, value]) => value !== ''));
  return parseEnv(WebEnvSchema, set);
}
