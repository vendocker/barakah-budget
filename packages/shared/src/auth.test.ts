import { describe, expect, it, test } from 'vitest';
import {
  AuthUserSchema,
  EmailLinkRequestSchema,
  EmailSchema,
  safeNext,
  UpdateProfileRequestSchema,
  VerifyEmailLinkRequestSchema,
} from './auth.js';

describe('safeNext', () => {
  it.each([
    ['/ledger/household', '/ledger/household'],
    ['/invite/abc?x=1', '/invite/abc?x=1'],
    ['//evil.example', '/'],
    ['/\\evil.example', '/'],
    ['https://evil.example', '/'],
    ['evil', '/'],
    [null, '/'],
    [undefined, '/'],
    ['', '/'],
    // Browsers drop tabs and line breaks from addresses, which would leave `//evil.example`.
    ['/\t/evil.example', '/'],
    ['/\n/evil.example', '/'],
  ])('%j -> %s', (input, expected) => {
    expect(safeNext(input)).toBe(expected);
  });
});

test('EmailSchema trims and lowercases', () => {
  expect(EmailSchema.parse('  Amina@Example.COM ')).toBe('amina@example.com');
  expect(EmailSchema.safeParse('not-an-email').error?.issues[0]?.message).toBe(
    'Enter a valid email address',
  );
});

test('a sign-in link goes home, in Bangla, unless asked otherwise', () => {
  expect(EmailLinkRequestSchema.parse({ email: 'a@b.co' })).toEqual({
    email: 'a@b.co',
    next: '/',
    locale: 'bn',
  });
  expect(EmailLinkRequestSchema.safeParse({ email: 'a@b.co', locale: 'fr' }).success).toBe(false);
  expect(EmailLinkRequestSchema.safeParse({ email: 'a@b.co', next: '/'.repeat(501) }).success).toBe(
    false,
  );
});

test('a link token has a sane length', () => {
  expect(VerifyEmailLinkRequestSchema.safeParse({ token: '' }).success).toBe(false);
  expect(VerifyEmailLinkRequestSchema.safeParse({ token: 'x'.repeat(201) }).success).toBe(false);
});

const user = {
  id: '6a1f2b9e-1c2d-4e5f-8a9b-0c1d2e3f4a5b',
  email: 'a@b.co',
  displayName: 'A',
  locale: 'bn',
  timezone: 'Asia/Dhaka',
};

test('AuthUserSchema strips unknown fields such as passwordHash', () => {
  expect(AuthUserSchema.parse({ ...user, passwordHash: 'secret' })).toEqual(user);
});

test('AuthUserSchema allows a user without an email', () => {
  expect(AuthUserSchema.parse({ ...user, email: null }).email).toBeNull();
});

test('the profile language is Bangla or English', () => {
  expect(UpdateProfileRequestSchema.parse({ locale: 'en' })).toEqual({ locale: 'en' });
  expect(UpdateProfileRequestSchema.safeParse({ locale: 'fr' }).success).toBe(false);
  expect(UpdateProfileRequestSchema.safeParse({}).success).toBe(false);
});
