import { describe, expect, test } from 'vitest';
import { calculateLandingRunway } from './runway';

const BDT = (major: number) => major * 100;

describe('calculateLandingRunway', () => {
  const input = {
    savingsMinor: BDT(120_000),
    expenseMinor: BDT(45_000),
    incomeMinor: BDT(55_000),
    monthsUntilIncome: 6 as const,
  };

  test('matches the design default example', () => {
    expect(calculateLandingRunway(input)).toEqual({
      runwayDays: 80,
      uncoveredDays: 100,
      shortfallMinor: BDT(150_000),
      monthlySurplusMinor: BDT(10_000),
      monthsToFill: 15,
      savingsCoverPlan: false,
    });
  });

  test('rounds the time to fill up and safely handles income at or below expenses', () => {
    expect(
      calculateLandingRunway({ ...input, savingsMinor: BDT(269_000), incomeMinor: BDT(55_000) }),
    ).toMatchObject({
      shortfallMinor: BDT(1_000),
      monthsToFill: 1,
    });
    expect(calculateLandingRunway({ ...input, incomeMinor: BDT(45_000) }).monthsToFill).toBeNull();
    expect(calculateLandingRunway({ ...input, incomeMinor: BDT(40_000) }).monthlySurplusMinor).toBe(
      0,
    );
  });

  test('handles zero spending, empty-as-zero amounts and enough savings for the selected term', () => {
    expect(
      calculateLandingRunway({ ...input, expenseMinor: 0, savingsMinor: BDT(0) }),
    ).toMatchObject({
      runwayDays: null,
      uncoveredDays: 0,
      shortfallMinor: 0,
      monthsToFill: 0,
      savingsCoverPlan: true,
    });
    expect(calculateLandingRunway({ ...input, savingsMinor: BDT(270_000) })).toMatchObject({
      uncoveredDays: 0,
      shortfallMinor: 0,
      monthsToFill: 0,
      savingsCoverPlan: true,
    });
  });
});
