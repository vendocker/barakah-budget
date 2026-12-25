import { formatMinor } from '@barakah/shared/money';
import { dateLocale, intlLocale, type Locale } from './config';

export interface Formatters {
  /** Minor units -> localized currency string. */
  money(minor: number, currency: string): string;
  /** 'YYYY-MM-DD' -> e.g. '19 Dec 2026'. */
  date(dateOnly: string): string;
  /** 'YYYY-MM-01' -> 'December 2026' / 'ডিসেম্বর ২০২৬' (Bangla digits, as the design has it). */
  month(monthKey: string): string;
  count(n: number): string;
}

export function makeFormatters(locale: Locale): Formatters {
  const dates = new Intl.DateTimeFormat(dateLocale(locale), {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
  });
  const months = new Intl.DateTimeFormat(locale === 'en' ? 'en-BD' : 'bn-BD', {
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  });
  const counts = new Intl.NumberFormat(intlLocale(locale));
  return {
    money: (minor, currency) =>
      formatMinor(
        minor,
        currency,
        currency === 'USD' && locale === 'en' ? 'en-US' : intlLocale(locale),
      ),
    date: (d) => dates.format(new Date(`${d}T00:00:00Z`)),
    month: (key) => months.format(new Date(`${key}T00:00:00Z`)),
    count: (n) => counts.format(n),
  };
}
