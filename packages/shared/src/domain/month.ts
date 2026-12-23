/** The calendar date at `at` in a time zone, as YYYY-MM-DD. */
export function localDate(at: Date, timeZone: string): string {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(at);
  const get = (type: string) => parts.find((p) => p.type === type)?.value ?? '';
  return `${get('year')}-${get('month')}-${get('day')}`;
}

/** The month at `at` in a time zone, as the date of its first day (YYYY-MM-01). */
export function monthKey(at: Date, timeZone: string): string {
  return `${localDate(at, timeZone).slice(0, 7)}-01`;
}

/** Moves a month key by whole months. */
export function shiftMonth(key: string, delta: number): string {
  const index = Number(key.slice(0, 4)) * 12 + (Number(key.slice(5, 7)) - 1) + delta;
  return `${Math.floor(index / 12)}-${String((index % 12) + 1).padStart(2, '0')}-01`;
}

/** Keeps a requested month inside [min, max]; anything invalid or outside falls back to `fallback`. */
export function resolveMonth(
  requested: string | null,
  bounds: { min: string; max: string },
  fallback: string,
): string {
  if (!requested || !/^\d{4}-(0[1-9]|1[0-2])-01$/.test(requested)) return fallback;
  return requested >= bounds.min && requested <= bounds.max ? requested : fallback;
}
