import { describe, expect, it } from 'vitest';
import { toAsciiDigits, toE164Bangladesh } from './phone.js';

// Ported from dev-taki src/features/auth/phone.test.ts.
describe('toE164Bangladesh', () => {
  it('converts a plain 11-digit Bangladeshi number', () => {
    expect(toE164Bangladesh('01712345678')).toBe('+8801712345678');
  });

  it('strips spaces and dashes before converting', () => {
    expect(toE164Bangladesh('017-1234 5678')).toBe('+8801712345678');
  });

  it('rejects a number missing the leading 0', () => {
    expect(toE164Bangladesh('1712345678')).toBeNull();
  });

  it('rejects a number that is too short', () => {
    expect(toE164Bangladesh('0171234567')).toBeNull();
  });

  it.each(['+8801712345678', '+880 1712-345678', '8801712345678', '+৮৮০১৭১২৩৪৫৬৭৮'])(
    'takes the international form a phone fills in: %s',
    (typed) => expect(toE164Bangladesh(typed)).toBe('+8801712345678'),
  );

  it.each(['+8801212345678', '+911712345678', '+88001712345678'])(
    'rejects another country or a wrong number: %s',
    (typed) => expect(toE164Bangladesh(typed)).toBeNull(),
  );

  it('rejects a non-mobile prefix (3rd digit must be 3-9)', () => {
    expect(toE164Bangladesh('01212345678')).toBeNull();
  });

  it('converts a number typed in Bangla digits', () => {
    expect(toE164Bangladesh('০১৭১২৩৪৫৬৭৮')).toBe('+8801712345678');
  });
});

it('toAsciiDigits turns Bangla digits into ASCII and leaves the rest', () => {
  expect(toAsciiDigits('০১২৩৪৫৬৭৮৯ 5a')).toBe('0123456789 5a');
});
