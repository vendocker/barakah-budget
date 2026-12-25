import type { AuthUser } from '@barakah/shared';
import type { Mail } from '../mail/mailer.service.js';

const COPY = {
  bn: {
    subject: 'বারাকাহ বাজেটে সাইন ইন',
    body: 'সাইন ইন করতে এই লিংকে ট্যাপ করুন। লিংকটি ১ ঘণ্টা চলবে।',
    ignore: 'আপনি এটি না চেয়ে থাকলে ইমেইলটি উপেক্ষা করুন।',
  },
  en: {
    subject: 'Sign in to Barakah Budget',
    body: 'Tap this link to sign in. It works for 1 hour.',
    ignore: 'If you did not ask for this, you can ignore this email.',
  },
};

/** The mail with a sign-in link. `link` is made by us and needs no escaping. */
export function signInEmail(locale: AuthUser['locale'], link: string): Omit<Mail, 'to'> {
  const { subject, body, ignore } = COPY[locale];
  return {
    subject,
    text: `${body}\n\n${link}\n\n${ignore}\n`,
    html: `<!doctype html><html lang="${locale}"><body><p>${body}</p><p><a href="${link}">${link}</a></p><p>${ignore}</p></body></html>`,
  };
}
