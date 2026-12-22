import { expect, test } from 'vitest';
import { toMinorNumber } from './money.js';

test('converts database bigints to JSON-safe numbers', () => {
  expect(toMinorNumber(0n)).toBe(0);
  expect(toMinorNumber(-12_550n)).toBe(-12_550);
  expect(toMinorNumber(BigInt(Number.MAX_SAFE_INTEGER))).toBe(Number.MAX_SAFE_INTEGER);
});

test('refuses to silently lose precision', () => {
  expect(() => toMinorNumber(BigInt(Number.MAX_SAFE_INTEGER) + 1n)).toThrow(/safe/);
});
