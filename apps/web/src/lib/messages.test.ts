import { expect, test } from 'vitest';
import { bn } from '../i18n/bn';
import { en } from '../i18n/en';
import { describeFailure } from './messages';

const fail = (status: number, extra: object = {}) => ({
  ok: false as const,
  status,
  message: 'Server said no',
  ...extra,
});

test('network failures explain what to do, offline first', () => {
  expect(describeFailure(fail(0), en, { offline: true })).toBe(
    'You appear to be offline. Check your connection and try again.',
  );
  expect(describeFailure(fail(0), en)).toBe(
    'We couldn’t reach the Barakah Budget server. It may be restarting; please try again in a moment.',
  );
  expect(describeFailure(fail(0), bn)).toBe(bn.errors.unreachable);
});

test('rate limits, field errors and server errors get friendly text', () => {
  expect(describeFailure(fail(429), en)).toBe(
    'Too many attempts. Please wait a minute and try again.',
  );
  expect(describeFailure(fail(400, { errors: { email: ['bad'] } }), en)).toBe(
    'Please fix the highlighted fields.',
  );
  expect(describeFailure(fail(502), en)).toBe(
    'Something went wrong on our side. Please try again.',
  );
});

test('other API messages pass through, translated when known', () => {
  expect(describeFailure(fail(401), en)).toBe('Server said no');
  expect(
    describeFailure({ ok: false, status: 401, message: 'Invalid email or password' }, bn),
  ).toBe('ইমেইল বা পাসওয়ার্ড সঠিক নয়');
});
