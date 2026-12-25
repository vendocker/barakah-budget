/** What a sector is for; it never changes. `family` is the one the Sunnah template adds. */
export type SectorKind =
  'emergency' | 'sadaqah' | 'investment' | 'goal' | 'family' | 'custom' | 'unallocated';

export type SectorSplit = {
  id: string;
  splitPercent: number | null;
  /** Paisa. A sector has a percent or a fixed amount, never both. */
  splitAmountMinor?: number | null;
  kind: SectorKind;
};
export type Allocation = { sectorId: string; amountMinor: number };

/** Percents have two decimals; sums are exact in hundredths. */
const hundredths = (percent: number) => Math.round(percent * 100);

/** Total of the split percents, exact to two places. */
export function percentTotal(percents: number[]): number {
  return percents.reduce((sum, p) => sum + hundredths(p), 0) / 100;
}

/**
 * Splits what was saved into whole taka per sector. Fixed amounts come first, in the order given
 * and each capped by what remains; percents then apply to what is left after them. The rounding
 * remainder and any share nobody claimed go to the unallocated sector, so nothing disappears.
 * Percents that add up past 100 are scaled down, so no amount is ever negative. A suggestion only.
 * Nothing saved (or a loss) suggests nothing.
 */
export function suggestAllocation(savedMinor: number, sectors: SectorSplit[]): Allocation[] {
  if (savedMinor <= 0 || sectors.length === 0) return [];

  const rows = sectors.map((sector) => ({ sector, amount: 0 }));
  let remaining = savedMinor;
  for (const row of rows) {
    const { kind, splitAmountMinor } = row.sector;
    if (kind === 'unallocated' || splitAmountMinor == null) continue;
    row.amount = Math.min(Math.max(splitAmountMinor, 0), remaining);
    remaining -= row.amount;
  }

  const base = remaining;
  const share = ({ kind, splitPercent, splitAmountMinor }: SectorSplit) =>
    kind === 'unallocated' || splitAmountMinor != null || splitPercent == null
      ? 0
      : Math.max(hundredths(splitPercent), 0);
  const whole = Math.max(
    rows.reduce((sum, { sector }) => sum + share(sector), 0),
    10_000,
  );
  for (const row of rows) {
    const part = share(row.sector);
    if (part === 0) continue;
    // As bigint: the largest amount times a share is more than a number holds exactly.
    row.amount = Number((BigInt(base) * BigInt(part)) / BigInt(whole) / 100n) * 100;
    remaining -= row.amount;
  }

  const sink = rows.find(({ sector }) => sector.kind === 'unallocated') ?? rows[0];
  if (sink) sink.amount += remaining;
  return rows.map(({ sector, amount }) => ({ sectorId: sector.id, amountMinor: amount }));
}

/** Three to six months of average spending, the usual emergency-fund range. */
export function emergencyTarget(avgMonthlySpentMinor: number): { min: number; max: number } {
  return { min: avgMonthlySpentMinor * 3, max: avgMonthlySpentMinor * 6 };
}

/** A month needs closing once it has ended and has no close row. Months are `YYYY-MM-01` keys. */
export function needsMonthClose(
  month: string,
  currentMonth: string,
  closed: ReadonlySet<string>,
): boolean {
  return month < currentMonth && !closed.has(month);
}

/** The earliest ended month that has a ledger row and no close row, or null when none is due. */
export function nextMonthToClose(
  months: string[],
  currentMonth: string,
  closed: ReadonlySet<string>,
): string | null {
  return [...months].sort().find((m) => needsMonthClose(m, currentMonth, closed)) ?? null;
}
