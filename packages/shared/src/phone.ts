const BANGLA_ZERO = 0x09e6;
const BD_MOBILE = /^01[3-9]\d{8}$/;

export function toAsciiDigits(input: string): string {
  return input.replace(/[\u09E6-\u09EF]/g, (ch) => String(ch.charCodeAt(0) - BANGLA_ZERO));
}

/** Converts a local Bangladeshi mobile number (ASCII or Bangla digits) to E.164, or null if it isn't one. */
export function toE164Bangladesh(input: string): string | null {
  const digits = toAsciiDigits(input.replace(/[\s-]/g, ''));
  if (!BD_MOBILE.test(digits)) return null;
  return `+880${digits.slice(1)}`;
}
