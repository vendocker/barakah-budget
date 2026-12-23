'use client';

import { useI18n } from '@barakah/ui/i18n/client';
import { cn } from '@barakah/ui/lib/utils';
import { Globe } from 'lucide-react';
import { control } from '../shell/styles';

/** Switches between the two languages. */
export function LanguageToggle() {
  const { t, locale, setLocale } = useI18n();
  return (
    <button
      type="button"
      data-slot="button"
      aria-label={`${t.language.switcherLabel}: EN | বাংলা`}
      onClick={() => setLocale(locale === 'bn' ? 'en' : 'bn')}
      className={cn(
        control,
        'flex min-h-11 items-center gap-2 rounded-full border border-border-strong px-3.5 text-sm font-medium',
      )}
    >
      <Globe aria-hidden="true" className="size-5" />
      EN | বাংলা
    </button>
  );
}
