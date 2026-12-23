import { z } from 'zod';

/** Name of the httpOnly session cookie set by the API. */
export const SESSION_COOKIE_NAME = 'barakah_session';

/** Trimmed, lowercased email (max 254 chars, RFC 5321). */
export const EmailSchema = z
  .string()
  .trim()
  .toLowerCase()
  .pipe(
    z
      .email({ error: 'Enter a valid email address' })
      .max(254, { error: 'Enter a valid email address' }),
  );

/** Passwords are kept exactly as typed; length limits only (NIST 800-63B). */
export const PASSWORD_MIN = 8;
export const PASSWORD_MAX = 128;
export const PasswordSchema = z
  .string()
  .min(PASSWORD_MIN, { error: `Use at least ${PASSWORD_MIN} characters` })
  .max(PASSWORD_MAX, { error: `Use at most ${PASSWORD_MAX} characters` });

/** The languages the app has. */
export const LocaleSchema = z.enum(['bn', 'en']);

export const RegisterRequestSchema = z.object({
  email: EmailSchema,
  name: z
    .string()
    .trim()
    .min(1, { error: 'Enter your name' })
    .max(100, { error: 'Use at most 100 characters' }),
  password: PasswordSchema,
  /** The language on screen while signing up; Bangla if left out. */
  locale: LocaleSchema.optional(),
});
export type RegisterRequest = z.infer<typeof RegisterRequestSchema>;

export const LoginRequestSchema = z.object({
  email: EmailSchema,
  // No length rules at login: wrong passwords get the same generic 401.
  password: z
    .string()
    .min(1, { error: 'Enter your password' })
    .max(PASSWORD_MAX, { error: 'Invalid email or password' }),
});
export type LoginRequest = z.infer<typeof LoginRequestSchema>;

/** The user as the API returns it. Never includes the password hash. */
export const AuthUserSchema = z.object({
  id: z.uuid(),
  email: z.string().nullable(),
  displayName: z.string(),
  /** UI language, saved on the profile. */
  locale: LocaleSchema,
  /** IANA zone: decides which month and day it is for this person. */
  timezone: z.string(),
});
export type AuthUser = z.infer<typeof AuthUserSchema>;

/** Body of PATCH /me. */
export const UpdateProfileRequestSchema = AuthUserSchema.pick({ locale: true });
export type UpdateProfileRequest = z.infer<typeof UpdateProfileRequestSchema>;
