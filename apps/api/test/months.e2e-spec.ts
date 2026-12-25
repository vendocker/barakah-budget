import { randomUUID } from 'node:crypto';
import { IncomeLineSchema, type MonthView, MonthViewSchema } from '@barakah/shared';
import type { INestApplication } from '@nestjs/common';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import type { IncomeKind, PrismaClient } from '../src/generated/prisma/client.js';
import { createHousehold, registerNew, type TestUser, testDb } from './helpers.js';
import { createTestApp } from './setup-e2e.js';

// Ports the month and income cases of dev-taki's supabase/tests/0002_budget.test.sql.
let app: INestApplication;
let db: PrismaClient;
let owner: TestUser;
let partner: TestUser;
let viewer: TestUser;
let stranger: TestUser;
/** The owner's personal ledger. */
let ledger: string;
let hhLedger: string;

const day = (d: string) => new Date(`${d}T00:00:00Z`);
const MAX = 999_999_999_999;

async function seedMonth(
  ledgerId: string,
  month: string,
  { goal = 0, lines = [] }: { goal?: number; lines?: [string, number, IncomeKind][] } = {},
): Promise<void> {
  await db.month.create({ data: { ledgerId, month: day(month), savingGoalMinor: goal } });
  await db.incomeLine.createMany({
    data: lines.map(([label, amountMinor, kind]) => ({
      ledgerId,
      month: day(month),
      label,
      amountMinor,
      kind,
    })),
  });
}
const view = async (user: TestUser, ledgerId: string, month: string): Promise<MonthView> =>
  MonthViewSchema.strict().parse(
    (await user.get(`/ledgers/${ledgerId}/months/${month}`).expect(200)).body,
  );
const monthRows = (ledgerId: string, month: string) =>
  db.month.count({ where: { ledgerId, month: day(month) } });

beforeAll(async () => {
  app = await createTestApp();
  db = testDb();
});

afterAll(async () => {
  await app?.close();
  await db?.$disconnect();
});

beforeEach(async () => {
  [owner, partner, viewer, stranger] = await Promise.all([
    registerNew(app),
    registerNew(app),
    registerNew(app),
    registerNew(app),
  ]);
  ledger = (await db.ledger.findUniqueOrThrow({ where: { ownerId: owner.id } })).id;
  hhLedger = (
    await createHousehold(db, 'Home', [
      [owner, 'PARTNER'],
      [partner, 'PARTNER'],
      [viewer, 'VIEWER'],
    ])
  ).ledgerId;
});

describe('opening a month', () => {
  it('starts empty the first time', async () => {
    expect(await view(owner, ledger, '2026-12-01')).toEqual({
      month: '2026-12-01',
      savingGoalMinor: 0,
      incomeLines: [],
      status: {
        income: 0,
        plannedLeft: 0,
        spent: 0,
        availableNow: 0,
        saved: 0,
        savingGoal: 0,
      },
      suggestedSavingGoalMinor: null,
      earliestMonth: '2026-12-01',
    });
    expect(await monthRows(ledger, '2026-12-01')).toBe(1);
  });

  it('copies the income lines and the goal of the latest earlier month, over a gap', async () => {
    await seedMonth(ledger, '2025-11-01', { goal: 1, lines: [['Old', 100, 'EXACT']] });
    await seedMonth(ledger, '2026-01-01', {
      goal: 100_000,
      lines: [
        ['Salary', 500_000, 'EXACT'],
        ['Tuition', 70_000, 'AVERAGE'],
      ],
    });
    const opened = await view(owner, ledger, '2026-12-01');
    expect(opened.savingGoalMinor).toBe(100_000);
    expect(opened.incomeLines.map(({ id: _id, ...line }) => line)).toEqual([
      { label: 'Salary', amountMinor: 500_000, kind: 'exact' },
      { label: 'Tuition', amountMinor: 70_000, kind: 'average' },
    ]);
    expect(opened.status).toEqual({
      income: 570_000,
      plannedLeft: 470_000,
      spent: 0,
      availableNow: 470_000,
      saved: 570_000,
      savingGoal: 100_000,
    });
    expect(opened.earliestMonth).toBe('2025-11-01');
  });

  it('copies nothing the second time, also after the lines were deleted', async () => {
    await seedMonth(ledger, '2026-11-01', { lines: [['Salary', 500_000, 'EXACT']] });
    const [line] = (await view(owner, ledger, '2026-12-01')).incomeLines;
    await owner.delete(`/ledgers/${ledger}/income-lines/${line?.id}`).expect(204);
    expect((await view(owner, ledger, '2026-12-01')).incomeLines).toEqual([]);
    // The month it was copied from keeps its own line.
    expect((await view(owner, ledger, '2026-11-01')).incomeLines).toHaveLength(1);
  });

  it('copies the last opened month once under concurrency', async () => {
    await seedMonth(ledger, '2026-01-01', {
      goal: 500_000,
      lines: [['বেতন', 3_800_000, 'EXACT']],
    });
    const views = await Promise.all(
      Array.from({ length: 5 }, () => view(owner, ledger, '2026-04-01')),
    );
    for (const v of views) {
      expect(v.savingGoalMinor).toBe(500_000);
      expect(v.incomeLines).toHaveLength(1);
    }
    expect(await monthRows(ledger, '2026-04-01')).toBe(1);
    expect(
      await db.incomeLine.count({ where: { ledgerId: ledger, month: day('2026-04-01') } }),
    ).toBe(1);
  });

  it('never opens a month for a viewer, who still sees a valid zero status', async () => {
    await seedMonth(hhLedger, '2026-04-01', { goal: 5, lines: [['বেতন', 100, 'EXACT']] });
    const seen = await view(viewer, hhLedger, '2026-05-01');
    expect(seen).toMatchObject({ savingGoalMinor: 0, incomeLines: [], status: { income: 0 } });
    expect(seen.earliestMonth).toBe('2026-04-01');
    expect(await monthRows(hhLedger, '2026-05-01')).toBe(0);
    // Once a partner opened it, the viewer sees it.
    await view(partner, hhLedger, '2026-05-01');
    expect((await view(viewer, hhLedger, '2026-05-01')).status.income).toBe(100);
  });

  it('hides the ledger from strangers and opens nothing for them', async () => {
    await stranger.get(`/ledgers/${ledger}/months/2027-01-01`).expect(404);
    await partner.get(`/ledgers/${ledger}/months/2027-01-01`).expect(404);
    expect(await monthRows(ledger, '2027-01-01')).toBe(0);
  });

  it('rejects anything but the first day of a real month', async () => {
    for (const month of ['2026-04-02', '2026-4-01', '2026-13-01', '0000-01-01', 'junk']) {
      await owner.get(`/ledgers/${ledger}/months/${month}`).expect(400);
    }
  });
});

describe('suggested saving goal', () => {
  it('is the mean saved in the last three earlier months, rounded down to ৳500', async () => {
    await seedMonth(ledger, '2026-01-01', { lines: [['Old', 9_000_000, 'EXACT']] });
    await seedMonth(ledger, '2026-03-01', { goal: 1, lines: [['A', 820_000, 'EXACT']] });
    await seedMonth(ledger, '2026-04-01', { lines: [['B', 990_000, 'EXACT']] });
    await seedMonth(ledger, '2026-06-01', { lines: [['C', 760_000, 'EXACT']] });
    expect((await view(owner, ledger, '2026-07-01')).suggestedSavingGoalMinor).toBe(850_000);
  });
});

describe('planned items', () => {
  it('lower what is left of the plan, not what can be spent now', async () => {
    await seedMonth(ledger, '2026-12-01', { goal: 10_000, lines: [['Salary', 100_000, 'EXACT']] });
    const before = (await view(owner, ledger, '2026-12-01')).status;
    const item = { name: 'x', itemKey: 'x', quantity: '1.5', unitPriceMinor: 7300 };
    await db.planItem.createMany({
      data: ['2026-12-01', '2026-11-01'].map((m) => ({
        ...item,
        ledgerId: ledger,
        month: day(m),
        tier: 'WANT' as const,
      })),
    });
    const { status } = await view(owner, ledger, '2026-12-01');
    expect(status).toEqual({ ...before, plannedLeft: before.plannedLeft - 10_950 });
  });
});

describe('expenses and transfers', () => {
  beforeAll(() => {
    vi.setSystemTime(new Date('2026-12-15T06:00:00Z'));
  });
  afterAll(() => {
    vi.useRealTimers();
  });
  it('counts spending on its date and a transfer on both ledger sides', async () => {
    await owner
      .post(`/transfers`, {
        id: randomUUID(),
        fromLedgerId: ledger,
        toLedgerId: hhLedger,
        amountMinor: 100_000,
        transferredOn: '2026-12-22',
      })
      .expect(201);
    await owner
      .post(`/ledgers/${hhLedger}/expenses`, {
        id: randomUUID(),
        spentOn: '2026-12-22',
        name: 'Rice',
        amountMinor: 65_000,
        paymentMethod: 'cash',
        planItemId: null,
        tier: 'need',
      })
      .expect(201);
    expect((await view(owner, hhLedger, '2026-12-01')).status).toMatchObject({
      income: 100_000,
      spent: 65_000,
      availableNow: 35_000,
    });
    expect((await view(owner, ledger, '2026-12-01')).status.income).toBe(-100_000);
  });

  it('refuses a transfer before the first accessible month of either ledger', async () => {
    await seedMonth(ledger, '2026-11-01', { goal: 12000 });
    const res = await owner
      .post('/transfers', {
        id: randomUUID(),
        fromLedgerId: ledger,
        toLedgerId: hhLedger,
        amountMinor: 100000,
        transferredOn: '2026-11-22',
      })
      .expect(400);
    expect(res.body.code).toBe('date_out_of_range');
    expect(await monthRows(hhLedger, '2026-11-01')).toBe(0);
    expect((await view(owner, ledger, '2026-11-01')).savingGoalMinor).toBe(12000);
  });
});

describe('saving goal', () => {
  const path = () => `/ledgers/${hhLedger}/months/2026-12-01`;

  it('is set by a partner, also before the month was opened', async () => {
    const res = await partner.patch(path(), { savingGoalMinor: 300_000 }).expect(200);
    expect(MonthViewSchema.strict().parse(res.body).status.savingGoal).toBe(300_000);
    expect((await view(owner, hhLedger, '2026-12-01')).savingGoalMinor).toBe(300_000);
  });

  it('is refused to a viewer and hidden from a stranger', async () => {
    await viewer.patch(path(), { savingGoalMinor: 1 }).expect(403);
    await stranger.patch(path(), { savingGoalMinor: 1 }).expect(404);
    expect(await monthRows(hhLedger, '2026-12-01')).toBe(0);
  });

  it('must be a whole amount of paisa we can store', async () => {
    for (const savingGoalMinor of [-1, 1.5, MAX + 1, '5', null]) {
      await owner.patch(path(), { savingGoalMinor }).expect(400);
    }
    await owner.patch(path(), { savingGoalMinor: MAX }).expect(200);
  });
});

describe('income lines', () => {
  const line = { month: '2026-12-01', label: ' বেতন ', amountMinor: 3_800_000, kind: 'exact' };
  const lines = () => `/ledgers/${hhLedger}/income-lines`;
  const add = async (body: object = line) =>
    IncomeLineSchema.strict().parse((await partner.post(lines(), body).expect(201)).body);

  it('are added, changed and deleted by a partner', async () => {
    const added = await add();
    expect(added).toMatchObject({ label: 'বেতন', amountMinor: 3_800_000, kind: 'exact' });
    expect((await view(owner, hhLedger, '2026-12-01')).status.income).toBe(3_800_000);

    const res = await owner.patch(`${lines()}/${added.id}`, { amountMinor: 1, kind: 'average' });
    expect(res.status).toBe(200);
    expect(IncomeLineSchema.strict().parse(res.body)).toEqual({
      ...added,
      amountMinor: 1,
      kind: 'average',
    });

    await owner.delete(`${lines()}/${added.id}`).expect(204);
    expect((await view(owner, hhLedger, '2026-12-01')).incomeLines).toEqual([]);
    await owner.delete(`${lines()}/${added.id}`).expect(404);
  });

  it('added to an unopened month still get the lines of the month before', async () => {
    await seedMonth(hhLedger, '2026-11-01', { lines: [['Rent', 100, 'EXACT']] });
    await add({ ...line, label: 'Bonus' });
    const { incomeLines } = await view(owner, hhLedger, '2026-12-01');
    expect(incomeLines.map((l) => l.label)).toEqual(['Bonus', 'Rent']);
  });

  it('are refused to a viewer and hidden from a stranger', async () => {
    const { id } = await add();
    await viewer.post(lines(), line).expect(403);
    await viewer.patch(`${lines()}/${id}`, { amountMinor: 1 }).expect(403);
    await viewer.delete(`${lines()}/${id}`).expect(403);
    await stranger.post(lines(), line).expect(404);
    await stranger.patch(`${lines()}/${id}`, { amountMinor: 1 }).expect(404);
    await stranger.delete(`${lines()}/${id}`).expect(404);
    expect((await view(viewer, hhLedger, '2026-12-01')).incomeLines).toHaveLength(1);
  });

  it('cannot be reached through, or moved to, another ledger', async () => {
    const { id } = await add();
    const mine = `/ledgers/${ledger}/income-lines`;
    await owner.patch(`${mine}/${id}`, { amountMinor: 1 }).expect(404);
    await owner.delete(`${mine}/${id}`).expect(404);
    await owner.patch(`${mine}/${randomUUID()}`, { amountMinor: 1 }).expect(404);
    await owner.delete(`${mine}/not-a-uuid`).expect(404);
    await owner.patch(`${lines()}/${id}`, { ledgerId: ledger, label: 'x' }).expect(200);
    expect(await db.incomeLine.findUnique({ where: { id } })).toMatchObject({
      ledgerId: hhLedger,
      label: 'x',
      amountMinor: 3_800_000n,
    });
  });

  it('need a name, a real month, a kind and an amount we can store', async () => {
    const wrong = [
      { label: '  ' },
      { label: 'x'.repeat(61) },
      { month: '2026-12-02' },
      { kind: 'EXACT' },
      { amountMinor: -1 },
      { amountMinor: 0.5 },
      { amountMinor: MAX + 1 },
    ];
    for (const w of wrong) await partner.post(lines(), { ...line, ...w }).expect(400);
    const { id } = await add({ ...line, amountMinor: MAX });
    for (const w of [{ label: ' ' }, { amountMinor: -1 }, { kind: 'x' }]) {
      await partner.patch(`${lines()}/${id}`, w).expect(400);
    }
  });
});

describe('the database', () => {
  it('keeps months to first days, and goals and amounts from going below zero', async () => {
    const month = day('2026-12-01');
    const bad = { ledgerId: ledger, month: day('2026-11-15') };
    await expect(db.month.create({ data: bad })).rejects.toThrow(/month_first_day/);
    await expect(
      db.month.create({ data: { ledgerId: ledger, month, savingGoalMinor: -1 } }),
    ).rejects.toThrow(/month_saving_goal/);
    const income = { label: 'x', kind: 'EXACT' as const };
    await expect(
      db.incomeLine.create({ data: { ...bad, ...income, amountMinor: 1 } }),
    ).rejects.toThrow(/income_line_first_day/);
    await expect(
      db.incomeLine.create({ data: { ledgerId: ledger, month, ...income, amountMinor: -1 } }),
    ).rejects.toThrow(/income_line_amount/);
  });
});
