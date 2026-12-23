export type Theme = 'dark' | 'light';
/** UI preference only (not a secret); written by the browser, read by the root layout. */
export const THEME_COOKIE = 'barakah_theme';
const MAX_AGE_SECONDS = 60 * 60 * 24 * 365;

/** Dark is the default: anything but `light` is dark. */
export function parseTheme(value: string | undefined): Theme {
  return value === 'light' ? 'light' : 'dark';
}

/** `document.cookie` value that saves the theme on this device. */
export function themeCookieString(theme: Theme, { secure }: { secure: boolean }): string {
  return `${THEME_COOKIE}=${theme}; path=/; max-age=${MAX_AGE_SECONDS}; samesite=lax${secure ? '; secure' : ''}`;
}
