import { type Locale, LOCALE_COOKIE, LOCALE_MAX_AGE_SECONDS } from './config';

/** `document.cookie` value that saves the language. Host-only unless a domain is given. */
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
