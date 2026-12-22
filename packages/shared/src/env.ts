import { z } from 'zod';

export const AppEnvSchema = z.enum(['development', 'staging', 'production', 'test']);
export type AppEnv = z.infer<typeof AppEnvSchema>;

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
