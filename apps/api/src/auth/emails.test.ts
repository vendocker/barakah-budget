import { expect, test } from 'vitest';
import { signInEmail } from './emails.js';

const link = 'https://b.example/auth/callback?token=abc';

test('writes the sign-in mail in the language asked for, as text and HTML', () => {
  const bn = signInEmail('bn', link);
  expect(bn.subject).toBe('বারাকাহ বাজেটে সাইন ইন');
  const en = signInEmail('en', link);
  expect(en.subject).toBe('Sign in to Barakah Budget');
  for (const [mail, body, ignore] of [
    [bn, 'সাইন ইন করতে এই লিংকে ট্যাপ করুন। লিংকটি ১ ঘণ্টা চলবে।', 'উপেক্ষা'],
    [en, 'Tap this link to sign in. It works for 1 hour.', 'ignore'],
  ] as const) {
    for (const part of [mail.text, mail.html]) {
      expect(part).toContain(body);
      expect(part).toContain(link);
      expect(part).toContain(ignore);
    }
    expect(mail.html).toContain(`href="${link}"`);
  }
});
