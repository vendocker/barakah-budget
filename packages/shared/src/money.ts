/** Minor units per major unit for the currencies we support (all two-decimal today). */
const MINOR_DIGITS = 2;

/**
 * "1,250.75" -> 125075. Strict: ASCII digits, optional thousands commas, at most 2 decimals, no sign.
 * Works on the digit string, never on floats. Null for anything else.
 */
export function parseMajorToMinor(input: string): number | null {
  const s = input.trim().replace(/,/g, '');
  const m = /^(\d+)(?:\.(\d{1,2}))?$/.exec(s);
  if (!m) return null;
  const minor = Number(`${m[1]}${(m[2] ?? '').padEnd(MINOR_DIGITS, '0')}`);
  return Number.isSafeInteger(minor) ? minor : null;
}

/** 12550 + 'BDT' -> "BDT 125.50" (format depends on locale; South Asian grouping for en-BD). */
export function formatMinor(amountMinor: number, currencyCode: string, locale = 'en-BD'): string {
  return new Intl.NumberFormat(locale, {
    style: 'currency',
    currency: currencyCode,
    minimumFractionDigits: MINOR_DIGITS,
  }).format(amountMinor / 10 ** MINOR_DIGITS);
}
