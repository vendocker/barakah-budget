import { describe, expect, it } from 'vitest';
import { UpdateProfileRequestSchema } from './auth.js';
import { CreateHouseholdRequestSchema } from './household.js';
import { CreateIncomeLineRequestSchema, OpenMonthSchema } from './months.js';
import { CreatePlanItemRequestSchema, ItemKeySchema, SaveVerdictRequestSchema } from './plan.js';

const income = (label: string) => ({ month: '2026-12-01', label, amountMinor: 1, kind: 'exact' });
const item = (name: string) => ({
  month: '2026-12-01',
  name,
  quantity: '1',
  unitPriceMinor: 1,
  tier: 'need',
  excess: false,
});
const verdict = (overrideReason: string) => ({
  tier: 'want',
  answers: { halal: true, risk: true, excess: false },
  overrideReason,
});

describe('text the database cannot keep, or nobody can see', () => {
  it.each([
    ['income line', (s: string) => CreateIncomeLineRequestSchema.safeParse(income(s))],
    ['plan item', (s: string) => CreatePlanItemRequestSchema.safeParse(item(s))],
    ['verdict key', (s: string) => ItemKeySchema.safeParse(s)],
    ['reason', (s: string) => SaveVerdictRequestSchema.safeParse(verdict(s))],
    ['household', (s: string) => CreateHouseholdRequestSchema.safeParse({ name: s })],
    ['person', (s: string) => UpdateProfileRequestSchema.safeParse({ displayName: s })],
  ])('is refused as the text of: %s', (_, parse) => {
    expect(parse('চাল ও ডাল').success).toBe(true);
    expect(parse('a\u0000b').success).toBe(false);
    expect(parse('a\u001bb').success).toBe(false);
  });

  it('leaves line breaks in a reason', () => {
    expect(SaveVerdictRequestSchema.safeParse(verdict('a\nb')).success).toBe(true);
  });
});

describe('a month that can be opened', () => {
  const ok = (month: string) => OpenMonthSchema.safeParse(month).success;
  const key = (delta: number) => {
    const now = new Date();
    return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + delta, 1))
      .toISOString()
      .slice(0, 10);
  };

  it('is this one, the next one, or an earlier one', () => {
    expect([key(-1), key(0), key(1), '2020-01-01'].map(ok)).toEqual([true, true, true, true]);
  });

  it('is not from before there were records, nor further ahead', () => {
    // One more than the next: it may be the next month already in the east.
    expect(['0001-01-01', '2019-12-01', key(3), '9999-01-01', '2026-12-02'].map(ok)).toEqual(
      Array(5).fill(false),
    );
  });
});
