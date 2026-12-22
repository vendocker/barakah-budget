/**
 * Barakah runway: how long cash on hand covers essential monthly outflow.
 *
 * Deliberately simple and transparent: savings ÷ (essentials + planned sadaqah/buffer).
 * No interest, returns, inflation or compounding are assumed. A month is counted as 30 days.
 * All amounts are integer minor units (paisa / cents), so the maths is exact.
 */

export const DAYS_PER_MONTH = 30;
/** The progress bar shows up to this many months. */
export const RUNWAY_SCALE_MONTHS = 12;

export type SavingsAnswer = 'yes' | 'zero' | 'undisclosed';
export type RunwayVerdict = 'critical' | 'rebuilding' | 'steady' | 'resilient';

export interface RunwayInput {
  answer: SavingsAnswer;
  savingsMinor: number;
  essentialsMinor: number;
  sadaqahMinor: number;
}

export interface RunwayMilestone {
  key: 'essentials' | 'cushion' | 'stability';
  months: number;
  targetMinor: number;
  reached: boolean;
  shortfallMinor: number;
}

export interface RunwayResult {
  status: 'ok' | 'undisclosed' | 'needs-spending';
  monthlyOutflowMinor: number;
  totalDays: number;
  months: number;
  days: number;
  verdict: RunwayVerdict;
  /** 0–1 position on a 12-month bar. */
  progress: number;
  milestones: RunwayMilestone[];
}

/** Labels live in the i18n dictionaries (runway.milestones). */
const MILESTONES = [
  { key: 'essentials', months: 1 },
  { key: 'cushion', months: 3 },
  { key: 'stability', months: 6 },
] as const;

export function verdictFor(totalDays: number): RunwayVerdict {
  if (totalDays < 30) return 'critical';
  if (totalDays < 90) return 'rebuilding';
  if (totalDays < 180) return 'steady';
  return 'resilient';
}

export function calculateRunway(input: RunwayInput): RunwayResult {
  const monthly = Math.max(0, input.essentialsMinor) + Math.max(0, input.sadaqahMinor);
  const savings = input.answer === 'yes' ? Math.max(0, input.savingsMinor) : 0;

  let totalDays = 0;
  let months = 0;
  let days = 0;
  if (monthly > 0) {
    // BigInt keeps savings × 30 exact even near Number.MAX_SAFE_INTEGER.
    const daysBig = (BigInt(savings) * BigInt(DAYS_PER_MONTH)) / BigInt(monthly);
    totalDays = Number(daysBig);
    months = Number(daysBig / BigInt(DAYS_PER_MONTH));
    days = Number(daysBig % BigInt(DAYS_PER_MONTH));
  }

  const milestones = MILESTONES.map((m) => {
    const targetMinor = monthly * m.months;
    return {
      ...m,
      targetMinor,
      reached: monthly > 0 && input.answer !== 'undisclosed' && savings >= targetMinor,
      shortfallMinor: Math.max(0, targetMinor - savings),
    };
  });

  const status =
    monthly === 0 ? 'needs-spending' : input.answer === 'undisclosed' ? 'undisclosed' : 'ok';
  return {
    status,
    monthlyOutflowMinor: monthly,
    totalDays,
    months,
    days,
    verdict: verdictFor(totalDays),
    progress: Math.min(1, totalDays / (RUNWAY_SCALE_MONTHS * DAYS_PER_MONTH)),
    milestones,
  };
}

export function formatRunway(months: number, days: number): string {
  const part = (n: number, unit: string) =>
    `${n.toLocaleString('en-US')} ${unit}${n === 1 ? '' : 's'}`;
  if (months === 0 && days === 0) return 'Less than a day';
  if (months === 0) return part(days, 'day');
  if (days === 0) return part(months, 'month');
  return `${part(months, 'month')}, ${part(days, 'day')}`;
}
