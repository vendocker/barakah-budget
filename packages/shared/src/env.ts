import { z } from 'zod';

export const AppEnvSchema = z.enum(['development', 'staging', 'production', 'test']);
export type AppEnv = z.infer<typeof AppEnvSchema>;

/** Cookie domain shared by subdomains, e.g. `.example.com`. Empty means unset (host-only cookies). */
export const CookieDomainSchema = z.preprocess(
  (v) => (v === '' ? undefined : v),
  z
    .string()
    .regex(/^\.[a-z0-9-]+(\.[a-z0-9-]+)+$/i, 'Use a leading dot, e.g. .example.com')
    .optional(),
);

export interface EnvIssue {
  key: string;
  message: string;
}

/** Thrown when environment variables fail validation. Lists every bad key at once. */
export class EnvValidationError extends Error {
  readonly issues: EnvIssue[];

  constructor(issues: EnvIssue[]) {
    super(
      [
        'Invalid environment configuration:',
        ...issues.map((i) => `  - ${i.key}: ${i.message}`),
      ].join('\n'),
    );
    this.name = 'EnvValidationError';
    this.issues = issues;
  }
}

/** Validate `source` (defaults to process.env) against a Zod schema. */
export function parseEnv<S extends z.ZodType>(
  schema: S,
  source: Record<string, string | undefined> = process.env,
): z.infer<S> {
  const result = schema.safeParse(source);
  if (result.success) return result.data;
  throw new EnvValidationError(
    result.error.issues.map((issue) => ({
      key: issue.path.map(String).join('.') || '(root)',
      message: issue.message,
    })),
  );
}
