'use client';

import { useI18n } from '@barakah/ui/i18n/client';
import type { Locale } from '@barakah/ui/i18n/config';
import { useEffect, useEffectEvent } from 'react';

/** The language on the profile wins over this device's: switches to it when they differ. */
export function SavedLocale({ saved }: { saved: Locale }) {
  const { locale, setLocale } = useI18n();
  const apply = useEffectEvent((next: Locale) => {
    if (next !== locale) setLocale(next);
  });
  useEffect(() => apply(saved), [saved]);
  return null;
}
