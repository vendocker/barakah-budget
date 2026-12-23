import { describe, expect, it } from 'vitest';
import { localDate, monthKey, resolveMonth, shiftMonth } from './month.js';

describe('monthKey', () => {
  it('stays in November before Dhaka midnight', () => {
    expect(monthKey(new Date('2026-11-30T17:30:00Z'), 'Asia/Dhaka')).toBe('2026-11-01');
  });
  it('rolls to December after Dhaka midnight', () => {
    expect(monthKey(new Date('2026-11-30T18:30:00Z'), 'Asia/Dhaka')).toBe('2026-12-01');
  });
  it('uses the given zone, not the host zone', () => {
    expect(monthKey(new Date('2026-11-30T18:30:00Z'), 'UTC')).toBe('2026-11-01');
    expect(monthKey(new Date('2026-01-31T18:30:00Z'), 'Asia/Dhaka')).toBe('2026-02-01');
  });
});

describe('localDate', () => {
  it('returns the local calendar date', () => {
    expect(localDate(new Date('2026-11-30T18:30:00Z'), 'Asia/Dhaka')).toBe('2026-12-01');
    expect(localDate(new Date('2026-11-30T17:30:00Z'), 'Asia/Dhaka')).toBe('2026-11-30');
  });
});

describe('shiftMonth', () => {
  it('moves across year boundaries', () => {
    expect(shiftMonth('2026-01-01', -1)).toBe('2025-12-01');
    expect(shiftMonth('2026-12-01', 1)).toBe('2027-01-01');
    expect(shiftMonth('2026-05-01', 0)).toBe('2026-05-01');
  });
});

describe('resolveMonth', () => {
  const bounds = { min: '2026-09-01', max: '2026-12-01' };
  const now = '2026-11-01';
  it('accepts a month inside the bounds, edges included', () => {
    expect(resolveMonth('2026-09-01', bounds, now)).toBe('2026-09-01');
    expect(resolveMonth('2026-12-01', bounds, now)).toBe('2026-12-01');
  });
  it('falls back to the current month when out of range, invalid or missing', () => {
    expect(resolveMonth('2026-08-01', bounds, now)).toBe(now);
    expect(resolveMonth('2027-01-01', bounds, now)).toBe(now);
    expect(resolveMonth('2026-11-15', bounds, now)).toBe(now);
    expect(resolveMonth('junk', bounds, now)).toBe(now);
    expect(resolveMonth(null, bounds, now)).toBe(now);
  });
  it('rejects a month number that does not exist, even between the bounds', () => {
    const newYear = { min: '2026-12-01', max: '2027-01-01' };
    expect(resolveMonth('2026-13-01', newYear, '2026-12-01')).toBe('2026-12-01');
  });
});
