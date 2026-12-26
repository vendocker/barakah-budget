import { AppEnvSchema, parseEnv } from '@barakah/shared';
import { z } from 'zod';

/** An http(s) address without a trailing slash, so that paths can be appended. */
const BaseUrlSchema = z
  .url({ protocol: /^https?$/, error: 'Use an http(s) address, e.g. https://budget.example.com' })
  .transform((url) => url.replace(/\/+$/, ''));

const BaseApiEnvSchema = z.object({
  APP_ENV: AppEnvSchema,
  APP_VERSION: z.string().min(1).default('dev'),
  PORT: z.coerce.number().int().positive().default(4000),
  DATABASE_URL: z.url(),
  DATABASE_URL_TEST: z.url().optional(),
  /** How long a sign-in lasts. */
  SESSION_TTL_DAYS: z.coerce.number().int().min(1).max(365).default(30),
  /** Sign-in attempts per minute per IP, for each kind of request. */
  AUTH_THROTTLE_LIMIT: z.coerce.number().int().positive().default(10),
  CORS_ORIGIN: z
    .string()
    .default('')
    .transform((s) =>
      s
        .split(',')
        .map((o) => o.trim())
        .filter(Boolean),
    ),
  /** Where people open the app. Sign-in links point here. */
  APP_URL: BaseUrlSchema,
  /** Where browsers reach this API; `/api` on APP_URL unless set. Google redirects back to it. */
  API_PUBLIC_URL: BaseUrlSchema.optional(),
  /** Mail server, e.g. smtps://user:password@smtp.example.com:465. */
  SMTP_URL: z.url({ protocol: /^smtps?$/, error: 'Use an smtp:// or smtps:// address' }),
  MAIL_FROM: z.string().default('Barakah Budget <no-reply@localhost>'),
  /** The main way to sign in: an emailed link or a code by SMS. */
  AUTH_MODE: z.enum(['email', 'phone']).default('email'),
  /** Sign in with Google: set both or neither. */
  GOOGLE_CLIENT_ID: z.string().optional(),
  GOOGLE_CLIENT_SECRET: z.string().optional(),
  /** Google's own addresses; only tests change them. */
  GOOGLE_TOKEN_URL: z.url().default('https://oauth2.googleapis.com/token'),
  GOOGLE_JWKS_URL: z.url().default('https://www.googleapis.com/oauth2/v3/certs'),
  /** `console` writes the messages to the log, for development. */
  SMS_PROVIDER: z.enum(['console', 'twilio']).default('console'),
  /** The most codes this server sends in 24 hours, because every SMS costs money. */
  SMS_DAILY_LIMIT: z.coerce.number().int().positive().default(500),
  TWILIO_ACCOUNT_SID: z.string().optional(),
  TWILIO_AUTH_TOKEN: z.string().optional(),
  TWILIO_FROM: z.string().optional(),
  /** Off unless asked for, so that a test server with copied accounts reminds nobody. */
  REMINDERS_ENABLED: z
    .enum(['true', 'false'])
    .default('false')
    .transform((value) => value === 'true'),
  /** Keys for push notifications: set all three or none. */
  VAPID_PUBLIC_KEY: z.string().optional(),
  VAPID_PRIVATE_KEY: z.string().optional(),
  /** Where a push service can reach whoever runs this server. */
  VAPID_SUBJECT: z
    .string()
    .regex(/^(mailto:|https:\/\/)./, { error: 'Use a mailto: or https:// address' })
    .optional(),
});

const VAPID_KEYS = ['VAPID_PUBLIC_KEY', 'VAPID_PRIVATE_KEY', 'VAPID_SUBJECT'] as const;

export const ApiEnvSchema = BaseApiEnvSchema.superRefine((env, ctx) => {
  const refuse = (key: keyof typeof env, message: string) =>
    ctx.addIssue({ code: 'custom', path: [key], message });

  if (env.GOOGLE_CLIENT_ID && !env.GOOGLE_CLIENT_SECRET) {
    refuse('GOOGLE_CLIENT_SECRET', 'Required together with GOOGLE_CLIENT_ID');
  }
  if (env.GOOGLE_CLIENT_SECRET && !env.GOOGLE_CLIENT_ID) {
    refuse('GOOGLE_CLIENT_ID', 'Required together with GOOGLE_CLIENT_SECRET');
  }
  if (env.SMS_PROVIDER === 'twilio') {
    for (const key of ['TWILIO_ACCOUNT_SID', 'TWILIO_AUTH_TOKEN', 'TWILIO_FROM'] as const) {
      if (!env[key]) refuse(key, 'Required when SMS_PROVIDER=twilio');
    }
  }
  if (VAPID_KEYS.some((key) => env[key])) {
    for (const key of VAPID_KEYS) {
      if (!env[key]) refuse(key, 'Set all three VAPID variables or none');
    }
  }
  if (env.APP_ENV === 'production' && env.AUTH_MODE === 'phone' && env.SMS_PROVIDER === 'console') {
    refuse('SMS_PROVIDER', 'Phone sign-in needs a real SMS provider in production');
  }
}).transform((env) => ({ ...env, API_PUBLIC_URL: env.API_PUBLIC_URL ?? `${env.APP_URL}/api` }));
export type ApiEnv = z.infer<typeof ApiEnvSchema>;

export function loadApiEnv(source: Record<string, string | undefined> = process.env): ApiEnv {
  // Compose passes a variable nobody set as an empty string.
  const set = Object.fromEntries(Object.entries(source).filter(([, value]) => value !== ''));
  return parseEnv(ApiEnvSchema, set);
}
