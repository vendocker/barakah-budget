import { expect, it } from 'vitest';
import { monthHasEnded } from './month-has-ended.js';

const at = (time: string) => new Date(time);

it('ends a month at midnight in Dhaka, not in UTC', () => {
  expect(monthHasEnded('2026-01-01', 'Asia/Dhaka', at('2026-01-31T17:59:00Z'))).toBe(false);
  expect(monthHasEnded('2026-01-01', 'Asia/Dhaka', at('2026-01-31T18:00:00Z'))).toBe(true);
});

// From dev-taki's 0004_savings.test.sql: 1 December, 00:30 in Dhaka, is still November in UTC.
it('reads the clock of the time zone it is given', () => {
  const now = at('2026-11-30T18:30:00Z');
  expect(monthHasEnded('2026-11-01', 'Asia/Dhaka', now)).toBe(true);
  expect(monthHasEnded('2026-11-01', 'UTC', now)).toBe(false);
  expect(monthHasEnded('2026-12-01', 'Asia/Dhaka', now)).toBe(false);
  expect(monthHasEnded('2026-10-01', 'Asia/Dhaka', now)).toBe(true);
});
