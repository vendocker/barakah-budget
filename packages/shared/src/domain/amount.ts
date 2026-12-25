import { toAsciiDigits } from '../phone.js';

export type ParseAmountResult =
  | { ok: true; /** Paisa. */ value: number }
  | { ok: false; error: 'empty' | 'invalid' | 'negative' | 'too_large' };

/** The largest amount we store, in paisa: ৳9,999,999,999.99. */
export const MAX_AMOUNT_MINOR = 999_999_999_999;

// Plain digits, Western grouping (1,234,567) or South Asian lakh grouping (12,34,567).
const NUMBER = /^(?:(\d+|\d{1,3}(?:,\d{3})+|\d{1,2}(?:,\d{2})+,\d{3})(?:\.(\d*))?|\.(\d+))$/;

/** What someone typed as taka, to paisa. Works on the digit string, never on floats. */
export function parseAmount(input: string): ParseAmountResult {
  let rest = toAsciiDigits(input).trim();
  if (rest === '') return { ok: false, error: 'empty' };
  let negative = false;
  if (/^[-\u2212\u2013]/.test(rest)) {
    negative = true;
    rest = rest.slice(1).trim();
  }
  if (rest.startsWith('৳')) rest = rest.slice(1).trim();
  const m = NUMBER.exec(rest);
  if (!m) return { ok: false, error: 'invalid' };
  if (negative) return { ok: false, error: 'negative' };

  const whole = (m[1] ?? '0').replace(/,/g, '');
  const frac = (m[2] ?? m[3] ?? '').padEnd(3, '0');
  let paisa = BigInt(whole) * 100n + BigInt(frac.slice(0, 2));
  if (frac.charAt(2) >= '5') paisa += 1n; // round half up on the decimal string
  if (paisa > BigInt(MAX_AMOUNT_MINOR)) return { ok: false, error: 'too_large' };
  return { ok: true, value: Number(paisa) };
}

/** The most decimals of a quantity: a millionth is finer than any scale in a kitchen or a shop. */
export const QUANTITY_DECIMALS = 6;

/**
 * What someone typed as a quantity, to a plain decimal number: "০.১২৫" -> "0.125". Null when it is
 * not one, or not more than zero. Never rounded: the price is multiplied by it.
 */
export function parseQuantity(input: string): string | null {
  const m = NUMBER.exec(toAsciiDigits(input).trim());
  if (!m) return null;
  const whole = (m[1] ?? '0').replace(/,/g, '').replace(/^0+(?=\d)/, '');
  const frac = (m[2] ?? m[3] ?? '').replace(/0+$/, '');
  if (frac.length > QUANTITY_DECIMALS || (whole === '0' && frac === '')) return null;
  return frac === '' ? whole : `${whole}.${frac}`;
}

/** 150000 -> "৳১,৫০০", and "−৳১,৫০০" for a negative amount: the sign goes before the taka sign. */
export function formatTaka(paisa: number, locale: 'bn' | 'en'): string {
  const whole = Math.round(paisa);
  const body = new Intl.NumberFormat(locale === 'bn' ? 'bn-BD' : 'en-BD', {
    maximumFractionDigits: 2,
  }).format(Math.abs(whole) / 100);
  return whole < 0 ? `\u2212৳${body}` : `৳${body}`;
}
