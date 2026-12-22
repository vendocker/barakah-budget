export const LOCALES = ['en', 'bn'] as const;
export type Locale = (typeof LOCALES)[number];
export const DEFAULT_LOCALE: Locale = 'en';
/** UI preference only (not a secret), readable by the browser so the switcher can set it. */
export const LOCALE_COOKIE = 'barakah_lang';
export const LOCALE_STORAGE_KEY = 'barakah_lang';
export const LOCALE_MAX_AGE_SECONDS = 60 * 60 * 24 * 365;

export function isLocale(value: unknown): value is Locale {
  return typeof value === 'string' && (LOCALES as readonly string[]).includes(value);
}

export function parseLocale(value: unknown): Locale {
  return isLocale(value) ? value : DEFAULT_LOCALE;
}

/**
 * Intl locale per UI language. Bangla keeps Latin digits (as Bangladeshi banks and wallets do)
 * so amounts align and read the same in both languages; month names and grouping are Bangla.
 */
export function intlLocale(locale: Locale): string {
  return locale === 'bn' ? 'bn-BD-u-nu-latn' : 'en-BD';
}

export function dateLocale(locale: Locale): string {
  return locale === 'bn' ? 'bn-BD-u-nu-latn' : 'en-GB';
}
