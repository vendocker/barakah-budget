import { expect, test } from 'vitest';
import { formatRunway } from './format-runway';

test('formatRunway uses plain words and singulars', () => {
  expect(formatRunway(0, 0)).toBe('Less than a day');
  expect(formatRunway(0, 1)).toBe('1 day');
  expect(formatRunway(1, 0)).toBe('1 month');
  expect(formatRunway(3, 12)).toBe('3 months, 12 days');
});
