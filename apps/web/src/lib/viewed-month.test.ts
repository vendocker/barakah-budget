import { expect, test } from 'vitest';
import { viewedMonth } from './viewed-month';

const now = new Date('2026-12-31T17:00:00Z'); // 23:00 on 31 December in Dhaka
const view = (m: string | null, at = now, earliest: string | null = null) =>
  viewedMonth(m, 'Asia/Dhaka', earliest, at);

test('without ?m it is the current month, and links carry no month', () => {
  expect(view(null)).toEqual({ month: '2026-12-01', prev: null, next: '2027-01-01', search: '' });
});

test('the next month is the furthest allowed', () => {
  expect(view('2027-01-01')).toEqual({
    month: '2027-01-01',
    prev: '2026-12-01',
    next: null,
    search: '?m=2027-01-01',
  });
  expect(view('2027-02-01').month).toBe('2026-12-01');
});

test('garbage falls back to the current month, also in the links', () => {
  for (const m of ['junk', '2026-13-01', '2026-12-15', '']) {
    expect(view(m).month).toBe('2026-12-01');
    expect(view(m).search).not.toContain('junk');
  }
});

test('the month turns at midnight in the profile time zone, not in UTC', () => {
  expect(view(null, new Date('2026-12-31T18:30:00Z')).month).toBe('2027-01-01');
});

test('goes back to the earliest month of the ledger, and no further', () => {
  expect(view('2026-11-01', now, '2026-10-01')).toEqual({
    month: '2026-11-01',
    prev: '2026-10-01',
    next: '2026-12-01',
    search: '?m=2026-11-01',
  });
  expect(view('2026-10-01', now, '2026-10-01').prev).toBeNull();
  expect(view('2026-09-01', now, '2026-10-01').month).toBe('2026-12-01');
});

test('a ledger that starts next month still shows this one', () => {
  expect(view(null, now, '2027-01-01')).toMatchObject({ month: '2026-12-01', prev: null });
});
