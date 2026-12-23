import { SignInResponseSchema } from '@barakah/shared';
import type { Locale } from '@barakah/ui/i18n/config';
import { browserApi } from '../../lib/browser-api';

export const sendEmailLink = (email: string, next: string, locale: Locale) =>
  browserApi('/auth/email-link', null, { method: 'POST', body: { email, next, locale } });

export const verifyEmailLink = (token: string) =>
  browserApi('/auth/email-link/verify', SignInResponseSchema, { method: 'POST', body: { token } });

/** `phone` in E.164. */
export const sendPhoneCode = (phone: string) =>
  browserApi('/auth/phone/send', null, { method: 'POST', body: { phone } });

export const verifyPhoneCode = (phone: string, code: string, next: string, locale: Locale) =>
  browserApi('/auth/phone/verify', SignInResponseSchema, {
    method: 'POST',
    body: { phone, code, next, locale },
  });
