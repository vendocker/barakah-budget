import { describe, expect, test } from 'vitest';
import {
  AuthUserSchema,
  LoginRequestSchema,
  RegisterRequestSchema,
  UpdateProfileRequestSchema,
} from './auth.js';

describe('RegisterRequestSchema', () => {
  const valid = { email: '  Amina@Example.COM ', name: ' Amina ', password: 'correct horse' };

  test('normalises email to trimmed lowercase and trims name', () => {
    expect(RegisterRequestSchema.parse(valid)).toEqual({
      email: 'amina@example.com',
      name: 'Amina',
      password: 'correct horse',
    });
  });

  test('keeps the password exactly as typed', () => {
    expect(RegisterRequestSchema.parse({ ...valid, password: ' spaced  pw ' }).password).toBe(
      ' spaced  pw ',
    );
  });

  test.each([
    ['short password', { ...valid, password: '1234567' }],
    ['overlong password', { ...valid, password: 'x'.repeat(129) }],
    ['bad email', { ...valid, email: 'not-an-email' }],
    ['empty name', { ...valid, name: '   ' }],
    ['long name', { ...valid, name: 'n'.repeat(101) }],
  ])('rejects %s', (_label, input) => {
    expect(RegisterRequestSchema.safeParse(input).success).toBe(false);
  });

  test('takes the language the person signed up in, if it is one the app has', () => {
    expect(RegisterRequestSchema.parse({ ...valid, locale: 'en' }).locale).toBe('en');
    expect(RegisterRequestSchema.safeParse({ ...valid, locale: 'fr' }).success).toBe(false);
  });

  test('accepts an 8 and a 128 character password', () => {
    expect(RegisterRequestSchema.safeParse({ ...valid, password: '12345678' }).success).toBe(true);
    expect(RegisterRequestSchema.safeParse({ ...valid, password: 'x'.repeat(128) }).success).toBe(
      true,
    );
  });
});

test('LoginRequestSchema normalises email and requires a password', () => {
  expect(LoginRequestSchema.parse({ email: 'A@B.CO', password: 'x' })).toEqual({
    email: 'a@b.co',
    password: 'x',
  });
  expect(LoginRequestSchema.safeParse({ email: 'a@b.co', password: '' }).success).toBe(false);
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

test('validation messages are written for people', () => {
  const r = RegisterRequestSchema.safeParse({ email: 'x', name: '', password: 'short' });
  expect(r.success).toBe(false);
  const fields = r.error?.flatten().fieldErrors;
  expect(fields).toEqual({
    email: ['Enter a valid email address'],
    name: ['Enter your name'],
    password: ['Use at least 8 characters'],
  });
  const login = LoginRequestSchema.safeParse({ email: 'a@b.co', password: '' });
  expect(login.error?.flatten().fieldErrors.password).toEqual(['Enter your password']);
});
