/** What a ledger month is made of. Every number is in paisa (integers). */
export type StatusInput = {
  incomeLines: number[];
  transfersIn: number[];
  transfersOut: number[];
  plannedTotals: number[];
  expenses: number[];
  savingGoal: number;
};

/** The figures of a ledger month, in paisa. */
export type LedgerStatus = {
  income: number;
  plannedLeft: number;
  spent: number;
  availableNow: number;
  saved: number;
  savingGoal: number;
};

/** ৳500: a suggested goal is a round amount. */
const GOAL_STEP = 50_000;

const sum = (xs: number[]): number => xs.reduce((acc, x) => acc + x, 0);

/**
 * The total of one plan line, rounded to the paisa, half up. `quantity` is a plain decimal number.
 * Works on its digits: 0.29 x 50 is 14.5, but as floats a little less, which rounds the other way.
 */
export function lineTotal(quantity: string | number, unitPriceMinor: number): number {
  const [whole = '0', fraction = ''] = String(quantity).split('.');
  const scale = 10n ** BigInt(fraction.length);
  return Number((BigInt(whole + fraction) * BigInt(unitPriceMinor) * 2n + scale) / (scale * 2n));
}

export function computeStatus(i: StatusInput): LedgerStatus {
  const income = sum(i.incomeLines) + sum(i.transfersIn) - sum(i.transfersOut);
  const spent = sum(i.expenses);
  return {
    income,
    plannedLeft: income - sum(i.plannedTotals) - i.savingGoal,
    spent,
    availableNow: income - spent - i.savingGoal,
    saved: income - spent,
    savingGoal: i.savingGoal,
  };
}

/** An input with these figures, to work out what an addition would do to them. */
export function statusInputOf(s: LedgerStatus): StatusInput {
  return {
    incomeLines: [s.income],
    transfersIn: [],
    transfersOut: [],
    plannedTotals: [s.income - s.savingGoal - s.plannedLeft],
    expenses: [s.spent],
    savingGoal: s.savingGoal,
  };
}

/** The status as it would be after planning or spending `amount`. */
export function previewAdd(
  i: StatusInput,
  add: { kind: 'plan' | 'expense'; amount: number },
): LedgerStatus {
  return computeStatus(
    add.kind === 'plan'
      ? { ...i, plannedTotals: [...i.plannedTotals, add.amount] }
      : { ...i, expenses: [...i.expenses, add.amount] },
  );
}

/** Can they buy it twice within the plan, and pay it in full now? */
export function wantChecks(
  itemTotal: number,
  s: LedgerStatus,
): { affordTwice: boolean; fullAmountNow: boolean } {
  return {
    affordTwice: 2 * itemTotal <= s.plannedLeft,
    fullAmountNow: itemTotal <= s.availableNow,
  };
}

/** How far the saved amount is behind the saving goal; 0 when it is met. */
export function goalShortfall(after: LedgerStatus): number {
  return Math.max(0, after.savingGoal - after.saved);
}

/** The mean of the last three months' savings, oldest first, without the months that lost money. */
export function suggestSavingGoal(pastSaved: number[]): number | null {
  const recent = pastSaved.slice(-3).filter((x) => x >= 0);
  if (recent.length === 0) return null;
  return Math.floor(sum(recent) / recent.length / GOAL_STEP) * GOAL_STEP;
}
