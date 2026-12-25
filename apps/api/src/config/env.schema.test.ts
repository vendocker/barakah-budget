import { EnvValidationError } from '@barakah/shared';
import { describe, expect, test } from 'vitest';
import { loadApiEnv } from './env.schema.js';

const valid = {
  APP_ENV: 'development',
  DATABASE_URL: 'postgresql://u:p@localhost:5432/db',
  CORS_ORIGIN: 'http://a, http://b',
  APP_URL: 'http://localhost:3000',
  SMTP_URL: 'smtp://localhost:1025',
};

/** The variables a bad environment is refused for. */
function refused(source: Record<string, string | undefined>): string[] {
  try {
    loadApiEnv(source);
  } catch (e) {
    expect(e).toBeInstanceOf(EnvValidationError);
    return (e as EnvValidationError).issues.map((i) => i.key);
  }
  return [];
}

describe('loadApiEnv', () => {
  test('applies defaults and splits CORS_ORIGIN', () => {
    const env = loadApiEnv(valid);
    expect(env.PORT).toBe(4000);
    expect(env.APP_VERSION).toBe('dev');
    expect(env.CORS_ORIGIN).toEqual(['http://a', 'http://b']);
  });

  test('reports the missing required variables', () => {
    expect(refused({})).toEqual(
      expect.arrayContaining(['APP_ENV', 'DATABASE_URL', 'APP_URL', 'SMTP_URL']),
    );
  });
});

describe('reminders', () => {
  const vapid = {
    VAPID_PUBLIC_KEY: 'public',
    VAPID_PRIVATE_KEY: 'private',
    VAPID_SUBJECT: 'mailto:owner@b.example',
  };

  test('are not sent unless the server is told to', () => {
    expect(loadApiEnv(valid).REMINDERS_ENABLED).toBe(false);
    expect(loadApiEnv({ ...valid, REMINDERS_ENABLED: '' }).REMINDERS_ENABLED).toBe(false);
    expect(loadApiEnv({ ...valid, REMINDERS_ENABLED: 'false' }).REMINDERS_ENABLED).toBe(false);
    expect(loadApiEnv({ ...valid, REMINDERS_ENABLED: 'true' }).REMINDERS_ENABLED).toBe(true);
    expect(refused({ ...valid, REMINDERS_ENABLED: 'yes' })).toEqual(['REMINDERS_ENABLED']);
  });

  test('push needs all three VAPID variables or none', () => {
    expect(refused({ ...valid, ...vapid })).toEqual([]);
    expect(refused({ ...valid, VAPID_PUBLIC_KEY: 'public' })).toEqual([
      'VAPID_PRIVATE_KEY',
      'VAPID_SUBJECT',
    ]);
    expect(refused({ ...valid, ...vapid, VAPID_PUBLIC_KEY: '' })).toEqual(['VAPID_PUBLIC_KEY']);
  });

  test('the VAPID subject is an address push services can write to', () => {
    expect(refused({ ...valid, ...vapid, VAPID_SUBJECT: 'owner@b.example' })).toEqual([
      'VAPID_SUBJECT',
    ]);
    expect(refused({ ...valid, ...vapid, VAPID_SUBJECT: 'https://b.example' })).toEqual([]);
  });
});

describe('sign-in settings', () => {
  test('sign in by email link unless told otherwise, without Google', () => {
    const env = loadApiEnv(valid);
    expect(env).toMatchObject({
      AUTH_MODE: 'email',
      SMS_PROVIDER: 'console',
      MAIL_FROM: 'Barakah Budget <no-reply@localhost>',
    });
    expect(env.GOOGLE_CLIENT_ID).toBeUndefined();
  });

  test('an empty value counts as not set (compose passes unset variables as empty)', () => {
    const env = loadApiEnv({
      ...valid,
      AUTH_MODE: '',
      GOOGLE_CLIENT_ID: '',
      GOOGLE_CLIENT_SECRET: '',
      SMS_PROVIDER: '',
      TWILIO_FROM: '',
      MAIL_FROM: '',
      API_PUBLIC_URL: '',
    });
    expect(env).toEqual(loadApiEnv(valid));
  });

  test('the API is under /api of the site unless it has its own address', () => {
    expect(loadApiEnv({ ...valid, APP_URL: 'https://b.example/' })).toMatchObject({
      APP_URL: 'https://b.example',
      API_PUBLIC_URL: 'https://b.example/api',
    });
    expect(loadApiEnv({ ...valid, API_PUBLIC_URL: 'http://localhost:4000/api/' })).toMatchObject({
      API_PUBLIC_URL: 'http://localhost:4000/api',
    });
  });

  test('refuses a mail server address that is not SMTP', () => {
    expect(refused({ ...valid, SMTP_URL: 'http://localhost:1025' })).toEqual(['SMTP_URL']);
  });

  test('Google needs both variables or neither', () => {
    expect(refused({ ...valid, GOOGLE_CLIENT_ID: 'id' })).toEqual(['GOOGLE_CLIENT_SECRET']);
    expect(refused({ ...valid, GOOGLE_CLIENT_SECRET: 's' })).toEqual(['GOOGLE_CLIENT_ID']);
    expect(refused({ ...valid, GOOGLE_CLIENT_ID: 'id', GOOGLE_CLIENT_SECRET: 's' })).toEqual([]);
  });

  test('refuses an unknown sign-in mode', () => {
    expect(refused({ ...valid, AUTH_MODE: 'sms' })).toEqual(['AUTH_MODE']);
  });

  test('Twilio needs its account, token and sender', () => {
    expect(refused({ ...valid, SMS_PROVIDER: 'twilio' })).toEqual([
      'TWILIO_ACCOUNT_SID',
      'TWILIO_AUTH_TOKEN',
      'TWILIO_FROM',
    ]);
  });

  test('phone sign-in in production needs a real SMS provider: codes must not go to the log', () => {
    const phone = { ...valid, AUTH_MODE: 'phone' };
    expect(refused({ ...phone, APP_ENV: 'production' })).toEqual(['SMS_PROVIDER']);
    expect(refused(phone)).toEqual([]);
  });
});
