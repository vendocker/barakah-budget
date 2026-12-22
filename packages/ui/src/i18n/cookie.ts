import { type Locale, LOCALE_COOKIE, LOCALE_MAX_AGE_SECONDS } from './config';

/** The `document.cookie` string that remembers the language, shared by subdomains when `domain` is set. */
export function localeCookieString(
  locale: Locale,
  { secure, domain }: { secure: boolean; domain?: string },
): string {
  return [
    `${LOCALE_COOKIE}=${locale}`,
    'path=/',
    `max-age=${LOCALE_MAX_AGE_SECONDS}`,
    'samesite=lax',
    ...(domain ? [`domain=${domain}`] : []),
    ...(secure ? ['secure'] : []),
  ].join('; ');
}
