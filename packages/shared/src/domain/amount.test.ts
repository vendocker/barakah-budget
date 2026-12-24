import { describe, expect, it } from 'vitest';
import { formatTaka, parseAmount, toAsciiDigits } from './amount.js';

const ok = (value: number) => ({ ok: true, value });
const bad = (error: string) => ({ ok: false, error });

// dev-taki's cases, in paisa.
describe('parseAmount', () => {
  it('parses Bangla digits', () => {
    expect(parseAmount('৩৫০০')).toEqual(ok(350_000));
    expect(parseAmount('১,৫০০')).toEqual(ok(150_000));
  });
  it('strips commas', () => {
    expect(parseAmount('3,500')).toEqual(ok(350_000));
  });
  it('handles Bangla digits with commas and decimals', () => {
    expect(parseAmount('৩,৫০০.৫০')).toEqual(ok(350_050));
    expect(parseAmount('১,২৫,০০০.৫')).toEqual(ok(12_500_050));
  });
  it('allows the taka sign and surrounding spaces', () => {
    expect(parseAmount('৳ 3,500')).toEqual(ok(350_000));
    expect(parseAmount(' ৳3500 ')).toEqual(ok(350_000));
  });
  it('rejects misplaced commas and inner spaces', () => {
    for (const s of ['1,2,3', ',,5', '1 2']) expect(parseAmount(s)).toEqual(bad('invalid'));
  });
  it('accepts Western and lakh grouping', () => {
    expect(parseAmount('1,234,567')).toEqual(ok(123_456_700));
    expect(parseAmount('12,34,567')).toEqual(ok(123_456_700));
    expect(parseAmount('১,০০,০০০')).toEqual(ok(10_000_000));
  });
  it('treats unicode minus and en dash as negative', () => {
    expect(parseAmount('\u221220')).toEqual(bad('negative'));
    expect(parseAmount('\u201320')).toEqual(bad('negative'));
  });
  it('rounds half up on the decimal string', () => {
    expect(parseAmount('1.005')).toEqual(ok(101));
  });
  it('accepts a leading decimal point', () => {
    expect(parseAmount('.5')).toEqual(ok(50));
  });
  it('rejects values above numeric(12,2)', () => {
    expect(parseAmount('10000000000')).toEqual(bad('too_large'));
    expect(parseAmount('9999999999.99')).toEqual(ok(999_999_999_999));
  });
  it('rejects empty', () => {
    expect(parseAmount('')).toEqual(bad('empty'));
    expect(parseAmount('  ')).toEqual(bad('empty'));
  });
  it('rejects negative', () => {
    expect(parseAmount('-20')).toEqual(bad('negative'));
    expect(parseAmount('-50')).toEqual(bad('negative'));
  });
  it('rejects invalid', () => {
    for (const s of ['abc', '1.2.3', '1e5']) expect(parseAmount(s)).toEqual(bad('invalid'));
  });
  it('rounds to 2 places', () => {
    expect(parseAmount('1.239')).toEqual(ok(124));
  });
});

it('toAsciiDigits turns Bangla digits only', () => {
  expect(toAsciiDigits('০১২৩৪৫৬৭৮৯ kg 5')).toBe('0123456789 kg 5');
});

describe('formatTaka', () => {
  it('prefixes the taka sign in English', () => {
    expect(formatTaka(350_000, 'en')).toBe('৳3,500');
    expect(formatTaka(350_050, 'en')).toBe('৳3,500.5');
  });
  it('uses Bangla digits in Bangla', () => {
    expect(formatTaka(350_000, 'bn')).toBe('৳৩,৫০০');
    expect(formatTaka(150_000, 'bn')).toBe('৳১,৫০০');
  });
  it('puts the minus sign before the taka sign', () => {
    expect(formatTaka(-150_000, 'bn')).toBe('−৳১,৫০০');
    expect(formatTaka(-150_000, 'en')).toBe('−৳1,500');
  });
  it('never shows a negative zero', () => {
    expect(formatTaka(-0, 'bn')).toBe('৳০');
    expect(formatTaka(-0.4, 'en')).toBe('৳0');
  });
});
