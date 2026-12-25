import { describe, expect, test } from 'vitest';
import { DAYS_PER_MONTH, calculateLandingRunway, calculateRunway } from './runway';

const BDT = (major: number) => major * 100;

describe('calculateRunway', () => {
  test('savings divided by monthly outflow, using 30-day months', () => {
    const r = calculateRunway({
      answer: 'yes',
      savingsMinor: BDT(300_000),
      essentialsMinor: BDT(100_000),
      sadaqahMinor: 0,
    });
    expect(DAYS_PER_MONTH).toBe(30);
    expect(r).toMatchObject({
      status: 'ok',
      totalDays: 90,
      months: 3,
      days: 0,
      verdict: 'steady',
      monthlyOutflowMinor: BDT(100_000),
    });
  });

  test('verdict bands: under 30 days critical, under 90 rebuilding, under 180 steady, else resilient', () => {
    const at = (days: number) =>
      calculateRunway({
        answer: 'yes',
        savingsMinor: days * 1000,
        essentialsMinor: 30_000,
        sadaqahMinor: 0,
      }).verdict;
    expect([at(29), at(30), at(89), at(90), at(179), at(180), at(400)]).toEqual([
      'critical',
      'rebuilding',
      'rebuilding',
      'steady',
      'steady',
      'resilient',
      'resilient',
    ]);
  });

  test('sadaqah or buffer commitment is part of the monthly outflow', () => {
    const r = calculateRunway({
      answer: 'yes',
      savingsMinor: BDT(60_000),
      essentialsMinor: BDT(25_000),
      sadaqahMinor: BDT(5_000),
    });
    expect(r).toMatchObject({ monthlyOutflowMinor: BDT(30_000), months: 2, days: 0 });
  });

  test('partial months round down to whole days', () => {
    const r = calculateRunway({
      answer: 'yes',
      savingsMinor: BDT(45_000),
      essentialsMinor: BDT(30_000),
      sadaqahMinor: 0,
    });
    expect(r).toMatchObject({ months: 1, days: 15, totalDays: 45 });
    const odd = calculateRunway({
      answer: 'yes',
      savingsMinor: 100,
      essentialsMinor: 7,
      sadaqahMinor: 0,
    });
    expect(odd.totalDays).toBe(428); // 100 * 30 / 7 = 428.57 -> 428
  });

  test('starting from zero ignores any typed savings', () => {
    const r = calculateRunway({
      answer: 'zero',
      savingsMinor: BDT(99_999),
      essentialsMinor: BDT(20_000),
      sadaqahMinor: 0,
    });
    expect(r).toMatchObject({ status: 'ok', totalDays: 0, verdict: 'critical' });
    expect(r.milestones.map((m) => m.shortfallMinor)).toEqual([
      BDT(20_000),
      BDT(60_000),
      BDT(120_000),
    ]);
  });

  test('prefer not to say gives targets but no runway', () => {
    const r = calculateRunway({
      answer: 'undisclosed',
      savingsMinor: BDT(1),
      essentialsMinor: BDT(10_000),
      sadaqahMinor: 0,
    });
    expect(r.status).toBe('undisclosed');
    expect(r.milestones.map((m) => [m.months, m.targetMinor])).toEqual([
      [1, BDT(10_000)],
      [3, BDT(30_000)],
      [6, BDT(60_000)],
    ]);
  });

  test('no monthly outflow yet asks for spending', () => {
    expect(
      calculateRunway({ answer: 'yes', savingsMinor: BDT(5), essentialsMinor: 0, sadaqahMinor: 0 })
        .status,
    ).toBe('needs-spending');
  });

  test('milestones report reached and shortfall; progress caps at 12 months', () => {
    const r = calculateRunway({
      answer: 'yes',
      savingsMinor: BDT(40_000),
      essentialsMinor: BDT(10_000),
      sadaqahMinor: 0,
    });
    expect(r.milestones.map((m) => [m.key, m.reached, m.shortfallMinor])).toEqual([
      ['essentials', true, 0],
      ['cushion', true, 0],
      ['stability', false, BDT(20_000)],
    ]);
    expect(r.progress).toBeCloseTo(4 / 12);
    expect(
      calculateRunway({
        answer: 'yes',
        savingsMinor: BDT(1e9),
        essentialsMinor: 100,
        sadaqahMinor: 0,
      }).progress,
    ).toBe(1);
  });

  test('stays exact for very large amounts', () => {
    const r = calculateRunway({
      answer: 'yes',
      savingsMinor: Number.MAX_SAFE_INTEGER,
      essentialsMinor: 3,
      sadaqahMinor: 0,
    });
    expect(r.totalDays).toBe(Number((BigInt(Number.MAX_SAFE_INTEGER) * 30n) / 3n));
  });
});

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
