import type { Viewport } from 'next';
import { cookies } from 'next/headers';
import { parseTheme, THEME_COOKIE } from './theme';

/** `generateViewport` of the new screens: the browser's own colours follow the chosen theme. */
export async function themeViewport(): Promise<Viewport> {
  return parseTheme((await cookies()).get(THEME_COOKIE)?.value) === 'light'
    ? { themeColor: '#f6f1e6', colorScheme: 'light' }
    : { themeColor: '#090f0d', colorScheme: 'dark' };
}
