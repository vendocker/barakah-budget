import { bn, en } from '@barakah/ui/i18n/dictionaries';
import { describe, expect, test } from 'vitest';
import { translateApiMessage, translateDataName } from './translate';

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

describe('translation helpers', () => {
  test('Bangla translates every message the API can send', () => {
    expect(API_MESSAGES.filter((m) => !(m in bn.api))).toEqual([]);
  });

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
