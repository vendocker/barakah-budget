import { describe, expect, it } from 'vitest';
import { monthKey } from './month.js';
import {
  type Allocation,
  emergencyTarget,
  needsMonthClose,
  nextMonthToClose,
  percentTotal,
  type SectorSplit,
  suggestAllocation,
} from './savings.js';

// Ports dev-taki's src/domain/savings.test.ts, in paisa.
const defaults: SectorSplit[] = [
  { id: 'em', kind: 'emergency', splitPercent: 40 },
  { id: 'sa', kind: 'sadaqah', splitPercent: 10 },
  { id: 'in', kind: 'investment', splitPercent: 30 },
  { id: 'go', kind: 'goal', splitPercent: 20 },
  { id: 'un', kind: 'unallocated', splitPercent: null },
];
const amounts = (r: Allocation[]) => r.map((x) => x.amountMinor);
const amountOf = (r: Allocation[], id: string) => r.find((x) => x.sectorId === id)?.amountMinor;
const total = (r: Allocation[]) => amounts(r).reduce((a, b) => a + b, 0);

describe('suggestAllocation', () => {
  it('splits 10001 taka by the default percents and sends the 1 taka left to unallocated', () => {
    const r = suggestAllocation(1000100, defaults);
    expect(amounts(r)).toEqual([400000, 100000, 300000, 200000, 100]);
    expect(total(r)).toBe(1000100);
  });

  it('sends undistributed percent to unallocated when the split sums to 70%', () => {
    const percent: Record<string, number> = { go: 0, in: 20 };
    const seventy = defaults.map((s) => ({ ...s, splitPercent: percent[s.id] ?? s.splitPercent }));
    const r = suggestAllocation(100000, seventy);
    expect(amountOf(r, 'em')).toBe(40000);
    expect(amountOf(r, 'un')).toBe(30000);
    expect(total(r)).toBe(100000);
  });

  it('returns [] when nothing was saved', () => {
    expect(suggestAllocation(-50000, defaults)).toEqual([]);
    expect(suggestAllocation(0, defaults)).toEqual([]);
  });

  it('gives whole taka to a sector and keeps the paisa in unallocated', () => {
    const r = suggestAllocation(100050, defaults);
    expect(amountOf(r, 'em')).toBe(40000);
    expect(amountOf(r, 'un')).toBe(50);
    expect(total(r)).toBe(100050);
  });

  it('puts the remainder in the first sector when there is no unallocated sector', () => {
    expect(total(suggestAllocation(10100, defaults.slice(0, 4)))).toBe(10100);
  });

  it('stays exact at the largest amount we store', () => {
    const r = suggestAllocation(999_999_999_999, defaults);
    expect(amounts(r)).toEqual([
      399_999_999_900, 99_999_999_900, 299_999_999_900, 199_999_999_900, 399,
    ]);
  });
});

describe('suggestAllocation with fixed amounts and bad data', () => {
  it('takes fixed amounts first, then percents of the rest, then the leftover to unallocated', () => {
    const r = suggestAllocation(1000000, [
      { id: 'em', kind: 'emergency', splitPercent: null, splitAmountMinor: 300000 },
      ...defaults.slice(1),
    ]);
    expect(amounts(r)).toEqual([300000, 70000, 210000, 140000, 280000]);
  });

  it('caps fixed amounts by what remains and never goes negative', () => {
    const r = suggestAllocation(100000, [
      { id: 'a', kind: 'emergency', splitPercent: null, splitAmountMinor: 80000 },
      { id: 'b', kind: 'goal', splitPercent: null, splitAmountMinor: 80000 },
      { id: 'un', kind: 'unallocated', splitPercent: null },
    ]);
    expect(amounts(r)).toEqual([80000, 20000, 0]);
  });

  it('never gives a negative amount when percents sum to 140', () => {
    const r = suggestAllocation(1000000, [
      { id: 'a', kind: 'emergency', splitPercent: 40 },
      { id: 'b', kind: 'sadaqah', splitPercent: 30 },
      { id: 'c', kind: 'investment', splitPercent: 40 },
      { id: 'd', kind: 'goal', splitPercent: 30 },
      { id: 'un', kind: 'unallocated', splitPercent: null },
    ]);
    expect(amounts(r).every((a) => a >= 0)).toBe(true);
    expect(total(r)).toBe(1000000);
  });
});

describe('emergencyTarget', () => {
  it('is three to six months of spending', () => {
    expect(emergencyTarget(2000000)).toEqual({ min: 6000000, max: 12000000 });
  });
});

describe('percentTotal', () => {
  it('sums percents without float drift', () => {
    expect(percentTotal([33.33, 33.33, 33.34])).toBe(100);
    expect(percentTotal([0.1, 0.2])).toBe(0.3);
  });
});

describe('needsMonthClose', () => {
  it('is true only for an ended month with no close row', () => {
    expect(needsMonthClose('2026-10-01', '2026-11-01', new Set())).toBe(true);
    expect(needsMonthClose('2026-11-01', '2026-11-01', new Set())).toBe(false);
    expect(needsMonthClose('2026-12-01', '2026-11-01', new Set())).toBe(false);
    expect(needsMonthClose('2026-10-01', '2026-11-01', new Set(['2026-10-01']))).toBe(false);
  });

  it('follows the profile clock: 2026-11-30 18:30 UTC is already December in Dhaka', () => {
    const at = new Date('2026-11-30T18:30:00Z');
    expect(needsMonthClose('2026-11-01', monthKey(at, 'Asia/Dhaka'), new Set())).toBe(true);
    expect(needsMonthClose('2026-11-01', monthKey(at, 'UTC'), new Set())).toBe(false);
    expect(needsMonthClose('2026-12-01', monthKey(at, 'Asia/Dhaka'), new Set())).toBe(false);
  });
});

describe('nextMonthToClose', () => {
  it('picks the earliest ended month that has data and no close row', () => {
    const months = ['2026-10-01', '2026-09-01', '2026-11-01'];
    const next = (closed: string[]) => nextMonthToClose(months, '2026-11-01', new Set(closed));
    expect(next([])).toBe('2026-09-01');
    expect(next(['2026-09-01'])).toBe('2026-10-01');
    expect(next(['2026-09-01', '2026-10-01'])).toBeNull();
    expect(nextMonthToClose([], '2026-11-01', new Set())).toBeNull();
  });
});
