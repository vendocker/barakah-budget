import { describe, expect, test } from 'vitest';
import { bn } from './bn';
import { intlLocale, isLocale, LOCALE_COOKIE, parseLocale } from './config';
import { en } from './en';
import { makeFormatters } from './format';

/** Every leaf path in a dictionary, e.g. "landing.pillars.0.title". Functions count as leaves. */
function paths(value: unknown, prefix = ''): string[] {
  if (typeof value === 'function' || typeof value === 'string') return [prefix];
  if (Array.isArray(value)) return value.flatMap((v, i) => paths(v, `${prefix}.${i}`));
  if (value && typeof value === 'object') {
    return Object.entries(value).flatMap(([k, v]) => paths(v, prefix ? `${prefix}.${k}` : k));
  }
  return [prefix];
}

function strings(value: unknown): string[] {
  if (typeof value === 'string') return [value];
  if (Array.isArray(value)) return value.flatMap(strings);
  if (value && typeof value === 'object') return Object.values(value).flatMap(strings);
  return [];
}

describe('dictionaries', () => {
  test('English and Bangla have exactly the same keys (api map aside)', () => {
    const strip = ({ api: _a, ...rest }: typeof en) => rest;
    expect(paths(strip(bn)).sort()).toEqual(paths(strip(en)).sort());
  });

  test('no empty strings in either language', () => {
    for (const dict of [en, bn]) expect(strings(dict).filter((s) => s.trim() === '')).toEqual([]);
  });

  test('function entries produce text in both languages', () => {
    expect(en.runway.duration(3, 12)).toBe('3 months, 12 days');
    expect(bn.runway.duration(3, 12)).toBe('3 মাস 12 দিন');
    expect(bn.runway.duration(0, 0)).toBe('এক দিনেরও কম');
    expect(en.ledger.viewOnly('Home')).toBe('Home (view only)');
  });
});

describe('config and formatting', () => {
  test('locale parsing', () => {
    expect(LOCALE_COOKIE).toBe('barakah_lang');
    expect([isLocale('bn'), isLocale('fr'), isLocale(undefined)]).toEqual([true, false, false]);
    expect([parseLocale('bn'), parseLocale('xx'), parseLocale(undefined)]).toEqual([
      'bn',
      'en',
      'en',
    ]);
    expect(intlLocale('bn')).toBe('bn-BD-u-nu-latn');
  });

  test('Latin digits in both languages, local currency style', () => {
    const plain = (s: string) => s.replace(/\u00a0/g, ' ');
    expect(plain(makeFormatters('en').money(15_000_050, 'BDT'))).toBe('BDT 150,000.50');
    expect(plain(makeFormatters('bn').money(15_000_050, 'BDT'))).toBe('1,50,000.50৳');
    expect(makeFormatters('en').date('2026-12-19')).toBe('19 Dec 2026');
    expect(makeFormatters('bn').date('2026-12-19')).toBe('19 ডিসে, 2026');
    expect(makeFormatters('bn').count(2000)).toBe('2,000');
  });

  test('month names follow the design: Bangla digits in Bangla', () => {
    expect(makeFormatters('en').month('2026-12-01')).toBe('December 2026');
    expect(makeFormatters('bn').month('2026-12-01')).toBe('ডিসেম্বর ২০২৬');
  });
});
