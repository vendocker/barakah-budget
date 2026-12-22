'use client';

import { useRouter } from 'next/navigation';
import { createContext, type ReactNode, useCallback, useContext, useMemo, useState } from 'react';
import { type Locale, LOCALE_COOKIE, LOCALE_MAX_AGE_SECONDS, LOCALE_STORAGE_KEY } from './config';
import { type Dictionary, dictionaries } from './dictionaries';
import { type Formatters, makeFormatters } from './format';

interface I18nContextValue {
  locale: Locale;
  t: Dictionary;
  fmt: Formatters;
  setLocale: (next: Locale) => void;
}

const I18nContext = createContext<I18nContextValue | null>(null);

/** Saves the choice where the server (cookie) and this browser (localStorage) can find it. */
export function persistLocale(locale: Locale) {
  const secure = window.location.protocol === 'https:' ? '; secure' : '';
  document.cookie = `${LOCALE_COOKIE}=${locale}; path=/; max-age=${LOCALE_MAX_AGE_SECONDS}; samesite=lax${secure}`;
  try {
    window.localStorage.setItem(LOCALE_STORAGE_KEY, locale);
  } catch {
    // Private mode or storage disabled: the cookie is enough.
  }
}

export function I18nProvider({
  locale: serverLocale,
  children,
}: {
  locale: Locale;
  children: ReactNode;
}) {
  const router = useRouter();
  // A just-picked language shows instantly in client components; server components follow on refresh.
  const [picked, setPicked] = useState<Locale | null>(null);
  const locale = picked ?? serverLocale;

  const setLocale = useCallback(
    (next: Locale) => {
      persistLocale(next);
      setPicked(next);
      document.documentElement.lang = next;
      router.refresh();
    },
    [router],
  );

  const value = useMemo(
    () => ({ locale, t: dictionaries[locale], fmt: makeFormatters(locale), setLocale }),
    [locale, setLocale],
  );
  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

export function useI18n(): I18nContextValue {
  const ctx = useContext(I18nContext);
  if (!ctx) throw new Error('useI18n must be used inside <I18nProvider>');
  return ctx;
}
