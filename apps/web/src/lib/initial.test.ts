import { expect, test } from 'vitest';
import { initial } from './initial';

test('the first letter, with its vowel sign in Bangla', () => {
  expect(initial('নাদিয়া রহমান')).toBe('না');
  expect(initial(' nadia')).toBe('N');
  expect(initial('')).toBe('');
});
