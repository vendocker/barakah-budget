import { AppEnvSchema, CookieDomainSchema, parseEnv } from '@barakah/shared';
import { z } from 'zod';

export const SiteEnvSchema = z.object({
  APP_ENV: AppEnvSchema,
  PORT: z.coerce.number().int().positive().default(3001),
  API_INTERNAL_URL: z.url(),
  APP_URL: z.url(),
  DOCS_URL: z.url(),
  SITE_URL: z.url(),
  COOKIE_DOMAIN: CookieDomainSchema,
});
export type SiteEnv = z.infer<typeof SiteEnvSchema>;

/** Read at request time (never at build time) so one image serves every environment. */
export function loadSiteEnv(source: Record<string, string | undefined> = process.env): SiteEnv {
  // Compose passes a variable nobody set as an empty string.
  const set = Object.fromEntries(
    Object.entries(source).filter(([key, value]) => value !== '' || key === 'COOKIE_DOMAIN'),
  );
  return parseEnv(SiteEnvSchema, set);
}
