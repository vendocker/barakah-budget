import { z } from 'zod';
import { TextSchema } from './text.js';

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

/** The languages the app has. */
export const LocaleSchema = z.enum(['bn', 'en']);

/**
 * Only same-origin paths may be a post-sign-in destination (no open redirect). Control characters
 * are refused because browsers drop them: `/<tab>/evil.example` would become `//evil.example`.
 */
export function safeNext(next: string | null | undefined): string {
  if (!next?.startsWith('/') || /^\/[/\\]/.test(next) || /\p{Cc}/u.test(next)) return '/';
  return next;
}

/** Where to go after signing in, as sent by the browser: pass it through `safeNext`. */
const NextSchema = z.string().max(500).default('/');

/** Body of POST /auth/email-link. */
export const EmailLinkRequestSchema = z.object({
  email: EmailSchema,
  next: NextSchema,
  /** The language on screen: of the mail, and of a new profile. */
  locale: LocaleSchema.default('bn'),
});
export type EmailLinkRequest = z.infer<typeof EmailLinkRequestSchema>;

/** Body of POST /auth/email-link/verify. */
export const VerifyEmailLinkRequestSchema = z.object({ token: z.string().min(1).max(200) });
export type VerifyEmailLinkRequest = z.infer<typeof VerifyEmailLinkRequestSchema>;

/** Body of POST /auth/phone/send. */
export const PhoneSendRequestSchema = z.object({ phone: z.string().max(40) });
export type PhoneSendRequest = z.infer<typeof PhoneSendRequestSchema>;

/** Body of POST /auth/phone/verify. */
export const PhoneVerifyRequestSchema = z.object({
  phone: z.string().max(40),
  code: z.string().regex(/^\d{6}$/),
  next: NextSchema,
  /** The language on screen, for a new profile. */
  locale: LocaleSchema.default('bn'),
});
export type PhoneVerifyRequest = z.infer<typeof PhoneVerifyRequestSchema>;

/** The user as the API returns it. Never includes internal fields. */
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

/** What a finished sign-in returns, together with the session cookie. */
export const SignInResponseSchema = z.object({ user: AuthUserSchema, next: z.string() });
export type SignInResponse = z.infer<typeof SignInResponseSchema>;

/** Longest name of a person. */
export const DISPLAY_NAME_MAX = 100;

/** Body of PATCH /me: what is to change, at least one of them. */
export const UpdateProfileRequestSchema = z
  .object({
    locale: LocaleSchema,
    displayName: TextSchema.trim().min(1).max(DISPLAY_NAME_MAX),
  })
  .partial()
  .refine((changes) => Object.keys(changes).length > 0, { error: 'Nothing to change' });
export type UpdateProfileRequest = z.infer<typeof UpdateProfileRequestSchema>;
