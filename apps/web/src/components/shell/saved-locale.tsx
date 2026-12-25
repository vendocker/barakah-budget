'use client';

import { useI18n } from '@barakah/ui/i18n/client';
import { type Locale, LOCALE_COOKIE } from '@barakah/ui/i18n/config';
import { useEffect, useEffectEvent } from 'react';

/**
 * The language on the profile wins over this device's: switches to it when they differ, and keeps it
 * on a device that has none yet, which also closes the question for it (LanguageModal).
 */
export function SavedLocale({ saved }: { saved: Locale }) {
  const { locale, setLocale } = useI18n();
  const apply = useEffectEvent((next: Locale) => {
    const kept = document.cookie.split('; ').some((c) => c.startsWith(`${LOCALE_COOKIE}=`));
    if (next !== locale || !kept) setLocale(next);
  });
  useEffect(() => apply(saved), [saved]);
  return null;
}
