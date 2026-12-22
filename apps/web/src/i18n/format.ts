import { formatMinor } from '@barakah/shared';
import { dateLocale, intlLocale, type Locale } from './config';

export interface Formatters {
  /** Minor units -> localized currency string. */
  money(minor: number, currency: string): string;
  /** 'YYYY-MM-DD' -> e.g. '19 Dec 2026'. */
  date(dateOnly: string): string;
  /** e.g. 'December 2026'. */
  month(date: Date): string;
  count(n: number): string;
}

export function makeFormatters(locale: Locale): Formatters {
  const dates = new Intl.DateTimeFormat(dateLocale(locale), {
    day: 'numeric',
    month: 'short',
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
    month: (d) => d.toLocaleDateString(dateLocale(locale), { month: 'long', year: 'numeric' }),
    count: (n) => counts.format(n),
  };
}
