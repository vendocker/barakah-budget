import { bn, en } from '@barakah/ui/i18n/dictionaries';
import { describe, expect, test } from 'vitest';
import { translateApiMessage } from './translate';

const API_MESSAGES = [
  'Validation failed',
  'Ledger not found',
  'You can only view this ledger',
  'Enter a valid email address',
];

describe('translation helpers', () => {
  test('Bangla translates every message the API can send', () => {
    expect(API_MESSAGES.filter((m) => !(m in bn.api))).toEqual([]);
  });

  test('API messages: Bangla when known, unchanged otherwise or in English', () => {
    expect(translateApiMessage('Ledger not found', bn)).toBe('বাজেটটি পাওয়া যায়নি');
    expect(translateApiMessage('Something new', bn)).toBe('Something new');
    expect(translateApiMessage('Ledger not found', en)).toBe('Ledger not found');
  });
});
