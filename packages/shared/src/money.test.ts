import { describe, expect, test } from 'vitest';
import { formatMinor, parseMajorToMinor } from './money.js';

describe('parseMajorToMinor', () => {
  test.each([
    ['125', 12_500],
    ['125.5', 12_550],
    ['125.50', 12_550],
    ['0.01', 1],
    [' 1,250.75 ', 125_075],
    ['০', null], // only ASCII digits
  ])('%j -> %j', (input, expected) => {
    expect(parseMajorToMinor(input)).toBe(expected);
  });

  test.each(['', 'abc', '1.234', '-5', '1e3', '.5', '1..2', '90071992547409.92'])(
    'rejects %j',
    (input) => {
      expect(parseMajorToMinor(input)).toBeNull();
    },
  );

  test('never goes through floating point', () => {
    // 0.29 * 100 === 28.999999999999996 in floating point.
    expect(parseMajorToMinor('0.29')).toBe(29);
    expect(parseMajorToMinor('1.15')).toBe(115);
  });
});

describe('formatMinor', () => {
  test('formats minor units in the currency', () => {
    const s = formatMinor(123_456_789, 'BDT');
    expect(s).toMatch(/1,23,45,67\d\.89|1,234,567\.89/);
    expect(s).toMatch(/BDT|৳/);
  });

  test('keeps the sign for negative balances', () => {
    expect(formatMinor(-5_000, 'BDT')).toMatch(/-.*50\.00/);
  });
});
