const BANGLA_ZERO = 0x09e6;
const BD_MOBILE = /^(?:\+?88)?(01[3-9]\d{8})$/;

export function toAsciiDigits(input: string): string {
  return input.replace(/[\u09E6-\u09EF]/g, (ch) => String(ch.charCodeAt(0) - BANGLA_ZERO));
}

/** Converts a Bangladeshi mobile number, with or without +880, in ASCII or Bangla digits, to E.164; null if it isn't one. */
export function toE164Bangladesh(input: string): string | null {
  const digits = toAsciiDigits(input.replace(/[\s-]/g, ''));
  const local = BD_MOBILE.exec(digits)?.[1];
  return local ? `+88${local}` : null;
}
