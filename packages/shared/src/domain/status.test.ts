import { describe, expect, it } from 'vitest';
import {
  computeStatus,
  goalShortfall,
  lineTotal,
  previewAdd,
  statusInputOf,
  type StatusInput,
  suggestSavingGoal,
  wantChecks,
} from './status.js';

// dev-taki's cases, in paisa.
const base: StatusInput = {
  incomeLines: [3_000_000, 2_000_000],
  transfersIn: [200_000],
  transfersOut: [],
  plannedTotals: [2_000_000, 960_000],
  expenses: [1_500_000],
  savingGoal: 800_000,
};

describe('computeStatus', () => {
  it('applies the ledger formulas to the reference figures', () => {
    expect(computeStatus(base)).toEqual({
      income: 5_200_000,
      plannedLeft: 1_440_000,
      spent: 1_500_000,
      availableNow: 2_900_000,
      saved: 3_700_000,
      savingGoal: 800_000,
    });
  });

  it('subtracts transfers out from income', () => {
    expect(computeStatus({ ...base, transfersOut: [100_000] }).income).toBe(5_100_000);
  });

  it('works with zero income and never yields NaN', () => {
    const s = computeStatus({
      incomeLines: [],
      transfersIn: [],
      transfersOut: [],
      plannedTotals: [],
      expenses: [50_000],
      savingGoal: 0,
    });
    expect(s.availableNow).toBe(-50_000);
    expect(s.saved).toBe(-50_000);
    for (const v of Object.values(s)) expect(Number.isNaN(v)).toBe(false);
  });
});

describe('wantChecks', () => {
  it('reports affordTwice true when twice the item fits in plannedLeft', () => {
    expect(wantChecks(350_000, computeStatus(base))).toEqual({
      affordTwice: true,
      fullAmountNow: true,
    });
  });

  it('reports affordTwice false when plannedLeft is too small', () => {
    const s = computeStatus({ ...base, plannedTotals: [2_000_000, 1_800_000] });
    expect(s.plannedLeft).toBe(600_000);
    expect(wantChecks(350_000, s)).toEqual({ affordTwice: false, fullAmountNow: true });
  });

  it('reports both checks false with zero income and a negative available balance', () => {
    const s = computeStatus({
      incomeLines: [],
      transfersIn: [],
      transfersOut: [],
      plannedTotals: [],
      expenses: [50_000],
      savingGoal: 0,
    });
    expect(s.availableNow).toBe(-50_000);
    expect(wantChecks(10_000, s)).toEqual({ affordTwice: false, fullAmountNow: false });
  });
});

describe('previewAdd', () => {
  it('an expense lowers availableNow and saved, not plannedLeft', () => {
    const before = computeStatus(base);
    const after = previewAdd(base, { kind: 'expense', amount: 350_000 });
    expect(after.availableNow).toBe(before.availableNow - 350_000);
    expect(after.saved).toBe(before.saved - 350_000);
    expect(after.plannedLeft).toBe(before.plannedLeft);
  });

  it('a plan lowers only plannedLeft', () => {
    const before = computeStatus(base);
    const after = previewAdd(base, { kind: 'plan', amount: 350_000 });
    expect(after.plannedLeft).toBe(before.plannedLeft - 350_000);
    expect(after.availableNow).toBe(before.availableNow);
    expect(after.saved).toBe(before.saved);
  });
});

describe('goalShortfall', () => {
  it('is the gap between the goal and what is saved', () => {
    const after = computeStatus({ ...base, expenses: [4_000_000] });
    expect(after.saved).toBe(1_200_000);
    expect(goalShortfall(after)).toBe(0);
  });

  it('is positive when saved is below the goal', () => {
    const after = computeStatus({ ...base, expenses: [4_500_000] });
    expect(after.saved).toBe(700_000);
    expect(goalShortfall(after)).toBe(100_000);
  });
});

describe('suggestSavingGoal', () => {
  it('uses the last three months, drops negatives, and floors the mean to ৳500', () => {
    expect(suggestSavingGoal([820_000, 990_000, -30_000, 760_000])).toBe(850_000);
  });

  it('returns null with no history', () => {
    expect(suggestSavingGoal([])).toBeNull();
  });
});

describe('fractional taka', () => {
  const fractional: StatusInput = {
    incomeLines: [15_004],
    transfersIn: [],
    transfersOut: [],
    plannedTotals: [],
    expenses: [10_001, 5_003],
    savingGoal: 0,
  };

  it('150.04 − 100.01 − 50.03 saves exactly zero, and never a negative zero', () => {
    const s = computeStatus(fractional);
    expect(s.saved).toBe(0);
    expect(s.availableNow).toBe(0);
    expect(s.spent).toBe(15_004);
  });

  it('shows no shortfall when saved exactly meets the goal', () => {
    const s = computeStatus({ ...fractional, incomeLines: [15_005], savingGoal: 1 });
    expect(s.saved).toBe(1);
    expect(goalShortfall(s)).toBe(0);
    expect(goalShortfall(computeStatus(fractional))).toBe(0);
  });

  it('wantChecks holds at the exact boundary', () => {
    // plannedLeft is exactly 30 paisa; an item of 15 fits twice.
    const s = computeStatus({ ...fractional, incomeLines: [10, 20], expenses: [] });
    expect(s.plannedLeft).toBe(30);
    expect(wantChecks(15, s)).toEqual({ affordTwice: true, fullAmountNow: true });
    expect(wantChecks(16, s)).toEqual({ affordTwice: false, fullAmountNow: true });
    expect(wantChecks(31, s).fullAmountNow).toBe(false);
  });

  it('rounds each plan line to the paisa', () => {
    // 3.333 kg × ৳30.00 is ৳99.99; 2.5 × ৳0.33 is 82.5 paisa, which counts as 83.
    expect(lineTotal('3.333', 3_000)).toBe(9_999);
    expect(lineTotal(2.5, 33)).toBe(83);
    const s = computeStatus({
      ...fractional,
      incomeLines: [9_999],
      expenses: [],
      plannedTotals: [lineTotal('3.333', 3_000)],
    });
    expect(s.plannedLeft).toBe(0);
  });
});

describe('statusInputOf', () => {
  it('gives the same figures, now and after an addition', () => {
    const input = statusInputOf(computeStatus(base));
    expect(computeStatus(input)).toEqual(computeStatus(base));
    for (const kind of ['plan', 'expense'] as const) {
      const add = { kind, amount: 12_345 };
      expect(previewAdd(input, add)).toEqual(previewAdd(base, add));
    }
  });
});

describe('lineTotal at the edges of a number', () => {
  it.each([
    ['0.29', 50, 15], // 14.5 exactly, but 14.499999999999998 as a float
    ['1.005', 1000, 1005],
    ['0.000001', 500_000, 1],
    ['0.000001', 499_999, 0],
    ['3', 333_333_333_333, 999_999_999_999],
    [2, 150, 300],
    [0.1, 5, 1],
  ])('%s x %s = %s', (quantity, price, total) => {
    expect(lineTotal(quantity, price)).toBe(total);
  });
});
