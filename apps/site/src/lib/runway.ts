/** A month is counted as 30 days. All amounts are integer minor units (paisa), so the maths is exact. */
export const DAYS_PER_MONTH = 30;

export interface LandingRunwayInput {
  savingsMinor: number;
  expenseMinor: number;
  incomeMinor: number;
  monthsUntilIncome: 3 | 6 | 9 | 12;
}

export interface LandingRunwayResult {
  runwayDays: number | null;
  uncoveredDays: number;
  shortfallMinor: number;
  monthlySurplusMinor: number;
  monthsToFill: number | null;
  savingsCoverPlan: boolean;
}

/**
 * How long savings cover the expenses once income stops, and how long it takes to fill the gap until
 * it starts again. No interest, returns or inflation are assumed.
 */
export function calculateLandingRunway(input: LandingRunwayInput): LandingRunwayResult {
  const savings = Math.max(0, Math.trunc(input.savingsMinor));
  const expense = Math.max(0, Math.trunc(input.expenseMinor));
  const income = Math.max(0, Math.trunc(input.incomeMinor));
  const planDays = input.monthsUntilIncome * DAYS_PER_MONTH;
  const runwayDays = expense === 0 ? null : Math.floor((savings * DAYS_PER_MONTH) / expense);
  const requiredMinor = expense * input.monthsUntilIncome;
  const shortfallMinor = Math.max(0, requiredMinor - savings);
  const monthlySurplusMinor = Math.max(0, income - expense);
  const uncoveredDays = runwayDays === null ? 0 : Math.max(0, planDays - runwayDays);

  return {
    runwayDays,
    uncoveredDays,
    shortfallMinor,
    monthlySurplusMinor,
    monthsToFill:
      shortfallMinor === 0
        ? 0
        : monthlySurplusMinor > 0
          ? Math.ceil(shortfallMinor / monthlySurplusMinor)
          : null,
    savingsCoverPlan: expense === 0 || (runwayDays !== null && runwayDays >= planDays),
  };
}
