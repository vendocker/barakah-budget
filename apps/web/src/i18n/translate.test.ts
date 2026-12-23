import { bn, en } from '@barakah/ui/i18n/dictionaries';
import { describe, expect, test } from 'vitest';
import { translateApiMessage } from './translate';

const API_MESSAGES = [
  'Invalid email or password',
  'An account with this email already exists',
  'Validation failed',
  'Ledger not found',
  'You can only view this ledger',
  'Enter a valid email address',
  'Enter your name',
  'Enter your password',
  'Use at least 8 characters',
  'Use at most 100 characters',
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
});
