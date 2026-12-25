'use client';

import { useRouter } from 'next/navigation';
import { createContext, type ReactNode, useCallback, useContext, useMemo, useState } from 'react';
import { type Locale, LOCALE_STORAGE_KEY } from './config';
import { localeCookieString } from './cookie';
import { type Dictionary, dictionaries } from './dictionaries';
import { type Formatters, makeFormatters } from './format';

interface I18nContextValue {
  locale: Locale;
  t: Dictionary;
  fmt: Formatters;
  setLocale: (next: Locale) => void;
  /** A language was set since the page opened. */
  picked: boolean;
}

const I18nContext = createContext<I18nContextValue | null>(null);

/** Saves the choice where the server (cookie) and this browser (localStorage) can find it. */
export function persistLocale(locale: Locale, cookieDomain?: string) {
  document.cookie = localeCookieString(locale, {
    secure: window.location.protocol === 'https:',
    domain: cookieDomain,
  });
  try {
    window.localStorage.setItem(LOCALE_STORAGE_KEY, locale);
  } catch {
    // Private mode or storage disabled: the cookie is enough.
  }
}

export function I18nProvider({
  locale: serverLocale,
  cookieDomain,
  children,
}: {
  locale: Locale;
  /** Shares the choice across subdomains, e.g. `.example.com`. Host-only when unset. */
  cookieDomain?: string;
  children: ReactNode;
}) {
  const router = useRouter();
  // A just-picked language shows instantly in client components; server components follow on refresh.
  const [picked, setPicked] = useState<Locale | null>(null);
  const locale = picked ?? serverLocale;

  const setLocale = useCallback(
    (next: Locale) => {
      persistLocale(next, cookieDomain);
      setPicked(next);
      document.documentElement.lang = next;
      router.refresh();
    },
    [router, cookieDomain],
  );

  const value = useMemo(
    () => ({
      locale,
      t: dictionaries[locale],
      fmt: makeFormatters(locale),
      setLocale,
      picked: picked !== null,
    }),
    [locale, setLocale, picked],
  );
  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

export function useI18n(): I18nContextValue {
  const ctx = useContext(I18nContext);
  if (!ctx) throw new Error('useI18n must be used inside <I18nProvider>');
  return ctx;
}
