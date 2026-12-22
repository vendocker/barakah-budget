import { cookies } from 'next/headers';
import { cache } from 'react';
import { isLocale, LOCALE_COOKIE, type Locale, parseLocale } from './config';
import { dictionaries } from './dictionaries';
import { makeFormatters } from './format';

/** The visitor's language from the cookie (English when unset). One read per request. */
export const getLocale = cache(async (): Promise<Locale> => {
  return parseLocale((await cookies()).get(LOCALE_COOKIE)?.value);
});

/** False on a first visit, which is when the language dialog is shown. */
export const hasLocaleChoice = cache(async (): Promise<boolean> => {
  return isLocale((await cookies()).get(LOCALE_COOKIE)?.value);
});

export const getI18n = cache(async () => {
  const locale = await getLocale();
  return { locale, t: dictionaries[locale], fmt: makeFormatters(locale) };
});
