import { expect, test } from 'vitest';
import { parseTheme, themeCookieString } from './theme';

test('dark unless the cookie says exactly light', () => {
  expect(parseTheme('light')).toBe('light');
  expect(parseTheme('dark')).toBe('dark');
  expect(parseTheme(undefined)).toBe('dark');
  expect(parseTheme('LIGHT')).toBe('dark');
});

test('the theme cookie lasts a year', () => {
  expect(themeCookieString('light', { secure: false })).toBe(
    'barakah_theme=light; path=/; max-age=31536000; samesite=lax',
  );
  expect(themeCookieString('dark', { secure: true })).toMatch(/; secure$/);
});
