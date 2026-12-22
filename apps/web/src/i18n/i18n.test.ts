import { describe, expect, test } from 'vitest';
import { bn } from './bn';
import { intlLocale, isLocale, LOCALE_COOKIE, parseLocale } from './config';
import { en } from './en';
import { makeFormatters } from './format';
import { translateApiMessage, translateDataName } from './translate';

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

const API_MESSAGES = [
  'Invalid email or password',
  'An account with this email already exists',
  'An account with this name already exists',
  'A category with this name already exists',
  'Account is archived',
  'Unknown account',
  'Category is archived',
  'Unknown category',
  'Unknown cursor',
  'Nothing to update',
  'Validation failed',
  '`from` must not be after `to`',
  'Amount exceeds the safe integer range',
  'Account not found',
  'Category not found',
  'Ledger not found',
  'Transaction not found',
  'Enter a name',
  'Enter a valid date',
  'Enter a valid email address',
  'Enter a whole number of minor units',
  'Enter an amount greater than 0',
  'Enter your name',
  'Enter your password',
  'Use at least 8 characters',
  'Use at most 60 characters',
  'Use at most 100 characters',
  'Use at most 500 characters',
];

describe('dictionaries', () => {
  test('English and Bangla have exactly the same keys (api and data maps aside)', () => {
    const strip = ({ api: _a, data: _d, ...rest }: typeof en) => rest;
    expect(paths(strip(bn)).sort()).toEqual(paths(strip(en)).sort());
  });

  test('no empty strings in either language', () => {
    for (const dict of [en, bn]) expect(strings(dict).filter((s) => s.trim() === '')).toEqual([]);
  });

  test('Bangla translates every message the API can send', () => {
    expect(API_MESSAGES.filter((m) => !(m in bn.api))).toEqual([]);
  });

  test('function entries produce text in both languages', () => {
    expect(en.runway.duration(3, 12)).toBe('3 months, 12 days');
    expect(bn.runway.duration(3, 12)).toBe('3 মাস 12 দিন');
    expect(bn.runway.duration(0, 0)).toBe('এক দিনেরও কম');
    expect(en.dashboard.acrossAccounts(1)).toBe('Across 1 account');
    expect(en.dashboard.acrossAccounts(2)).toBe('Across 2 accounts');
  });
});

describe('translation helpers', () => {
  test('API messages: Bangla when known, unchanged otherwise or in English', () => {
    expect(translateApiMessage('Invalid email or password', bn)).toBe('ইমেইল বা পাসওয়ার্ড সঠিক নয়');
    expect(translateApiMessage('Something new', bn)).toBe('Something new');
    expect(translateApiMessage('Invalid email or password', en)).toBe('Invalid email or password');
  });

  test('seeded names are translated; user names are left alone', () => {
    expect(translateDataName('Food & groceries', bn)).toBe('খাবার ও বাজার');
    expect(translateDataName('Personal', bn)).toBe('ব্যক্তিগত');
    expect(translateDataName('My bKash', bn)).toBe('My bKash');
    expect(translateDataName('Food & groceries', en)).toBe('Food & groceries');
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
});
