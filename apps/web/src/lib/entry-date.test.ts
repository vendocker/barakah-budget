import { describe, expect, it } from 'vitest';
import { defaultEntryDate } from './entry-date';

describe('defaultEntryDate', () => {
  const now = new Date('2026-11-30T20:00:00Z');

  it('uses today in the profile timezone for the current month', () => {
    expect(defaultEntryDate(now, 'Asia/Dhaka', '2026-12-01')).toBe('2026-12-01');
    expect(defaultEntryDate(now, 'UTC')).toBe('2026-11-30');
  });

  it('uses the viewed month start when another month is open', () => {
    expect(defaultEntryDate(now, 'Asia/Dhaka', '2026-11-01')).toBe('2026-11-01');
  });
});

it('changes month at local midnight in Dhaka', () => {
  const at = new Date('2026-11-30T18:30:00Z');
  expect(defaultEntryDate(at, 'Asia/Dhaka')).toBe('2026-12-01');
  expect(defaultEntryDate(at, 'UTC')).toBe('2026-11-30');
});
