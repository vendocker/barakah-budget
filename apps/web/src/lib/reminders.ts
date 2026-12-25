/** Reminder times are five-minute steps from 00:00 to 23:50 (the API accepts nothing else). */
export function snapReminderTime(value: string): string {
  const [h = NaN, m = NaN] = value.split(':').map(Number);
  if (!Number.isFinite(h) || !Number.isFinite(m)) return '21:00';
  const total = Math.min(h * 60 + Math.floor(m / 5) * 5, 23 * 60 + 50);
  return `${String(Math.floor(total / 60)).padStart(2, '0')}:${String(total % 60).padStart(2, '0')}`;
}

const DEFAULT_TIMEZONE = 'Asia/Dhaka';

/** For browsers that cannot name the zones they know. */
const FALLBACK_ZONES = [
  'Asia/Dhaka',
  'Asia/Kolkata',
  'Asia/Karachi',
  'Asia/Dubai',
  'Asia/Riyadh',
  'Asia/Kuala_Lumpur',
  'Asia/Singapore',
  'Europe/London',
  'Europe/Paris',
  'America/New_York',
  'America/Chicago',
  'America/Los_Angeles',
  'Australia/Sydney',
  'UTC',
];

function supportedZones(): string[] {
  try {
    const zones = Intl.supportedValuesOf('timeZone');
    if (zones.length > 0) return zones;
  } catch {
    // An older browser.
  }
  return FALLBACK_ZONES;
}

/** The zones to choose from; the saved one is kept even when the browser's list lacks it. */
export function timezoneOptions(current?: string): string[] {
  const zones = supportedZones();
  const list = zones.includes(DEFAULT_TIMEZONE) ? zones : [DEFAULT_TIMEZONE, ...zones];
  return current && !list.includes(current) ? [current, ...list] : list;
}
