import { expect, test } from 'vitest';
import { fromDateOnly, toDateOnly } from './dates.js';

test('date-only values round-trip without time-zone drift', () => {
  for (const d of ['2026-01-01', '2026-02-28', '2028-02-29', '2026-12-31']) {
    expect(toDateOnly(fromDateOnly(d))).toBe(d);
  }
  expect(fromDateOnly('2026-12-19').toISOString()).toBe('2026-12-19T00:00:00.000Z');
});
