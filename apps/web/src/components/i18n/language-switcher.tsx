'use client';

import type { Locale } from '@barakah/ui/i18n/config';
import { useI18n } from '@barakah/ui/i18n/client';

const OPTIONS: { locale: Locale; short: string; name: string }[] = [
  { locale: 'en', short: 'EN', name: 'English' },
  { locale: 'bn', short: 'বাংলা', name: 'বাংলা (Bangla)' },
];

/** Compact EN | বাংলা toggle for the landing header and app bar. */
export function LanguageSwitcher() {
  const { locale, setLocale, t } = useI18n();
  return (
    <div className="lang-switch" role="group" aria-label={t.language.switcherLabel}>
      {OPTIONS.map((o) => (
        <button
          key={o.locale}
          type="button"
          lang={o.locale}
          aria-label={o.name}
          aria-pressed={locale === o.locale}
          onClick={() => locale !== o.locale && setLocale(o.locale)}
        >
          {o.short}
        </button>
      ))}
    </div>
  );
}
