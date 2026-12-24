import { randomUUID } from 'node:crypto';
import { type PlanItem, PlanItemSchema, VerdictSchema } from '@barakah/shared';
import type { INestApplication } from '@nestjs/common';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import type { PrismaClient } from '../src/generated/prisma/client.js';
import { createHousehold, registerNew, type TestUser, testDb } from './helpers.js';
import { createTestApp } from './setup-e2e.js';

// Ports the plan item and verdict cases of dev-taki's supabase/tests/0002_budget.test.sql.
let app: INestApplication;
let db: PrismaClient;
let wife: TestUser;
let husband: TestUser;
let viewer: TestUser;
let stranger: TestUser;
/** The wife's personal ledger. */
let personal: string;
let household: string;

const MAX = 999_999_999_999;
const code = (value: string) => (res: { body: { code?: string } }) =>
  expect(res.body.code).toBe(value);

beforeAll(async () => {
  app = await createTestApp();
  db = testDb();
});

afterAll(async () => {
  await app?.close();
  await db?.$disconnect();
});

beforeEach(async () => {
  [wife, husband, viewer, stranger] = await Promise.all([
    registerNew(app),
    registerNew(app),
    registerNew(app),
    registerNew(app),
  ]);
  personal = (await db.ledger.findUniqueOrThrow({ where: { ownerId: wife.id } })).id;
  household = (
    await createHousehold(db, 'Home', [
      [wife, 'PARTNER'],
      [husband, 'PARTNER'],
      [viewer, 'VIEWER'],
    ])
  ).ledgerId;
});

const rice = {
  month: '2026-11-01',
  name: ' চাল ',
  quantity: '1.5',
  unitPriceMinor: 7300,
  tier: 'necessity',
  excess: false,
};
const items = (ledgerId: string) => `/ledgers/${ledgerId}/plan-items`;
const add = async (user: TestUser, ledgerId: string, body: object = rice): Promise<PlanItem> =>
  PlanItemSchema.strict().parse((await user.post(items(ledgerId), body).expect(201)).body);
const list = async (user: TestUser, ledgerId: string, month = '2026-11-01') =>
  PlanItemSchema.strict()
    .array()
    .parse((await user.get(`${items(ledgerId)}?month=${month}`).expect(200)).body);

describe('plan items', () => {
  it('are added by a partner, who is remembered as the author', async () => {
    const added = await add(husband, household, { ...rice, createdBy: wife.id, itemKey: 'x' });
    expect(added).toMatchObject({
      month: '2026-11-01',
      name: 'চাল',
      itemKey: 'চাল',
      quantity: '1.5',
      unitPriceMinor: 7300,
      tier: 'necessity',
      excess: false,
      createdBy: husband.id,
    });
    expect(await list(wife, household)).toEqual([added]);
    expect(await list(wife, household, '2026-12-01')).toEqual([]);
    expect(await list(wife, personal)).toEqual([]);
  });

  it('are listed by name', async () => {
    for (const name of ['b', 'c', 'a']) await add(wife, personal, { ...rice, name });
    expect((await list(wife, personal)).map((i) => i.name)).toEqual(['a', 'b', 'c']);
  });

  it('change only in quantity and price, and keep their author', async () => {
    const added = await add(husband, household);
    const path = `${items(household)}/${added.id}`;
    const res = await wife.patch(path, {
      quantity: '2',
      unitPriceMinor: 0,
      name: 'Other',
      tier: 'want',
      createdBy: wife.id,
    });
    expect(res.status).toBe(200);
    const changed = { ...added, quantity: '2', unitPriceMinor: 0 };
    expect(PlanItemSchema.strict().parse(res.body)).toEqual(changed);
    expect(await list(husband, household)).toEqual([changed]);
  });

  it('have a quantity as fine as the app can edit, no finer', async () => {
    await add(wife, personal, { ...rice, quantity: '0.123456' });
    await wife.post(items(personal), { ...rice, quantity: '0.1234567' }).expect(400);
  });

  it('are deleted, once', async () => {
    const { id } = await add(husband, household);
    await wife.delete(`${items(household)}/${id}`).expect(204);
    expect(await list(wife, household)).toEqual([]);
    await wife
      .delete(`${items(household)}/${id}`)
      .expect(404)
      .expect(code('plan_item_not_found'));
  });

  it('open the month they are added to', async () => {
    await add(wife, personal);
    expect(await db.month.count({ where: { ledgerId: personal } })).toBe(1);
  });

  it('are read but not changed by a viewer', async () => {
    const added = await add(husband, household);
    expect(await list(viewer, household)).toEqual([added]);
    await viewer.post(items(household), rice).expect(403);
    await viewer.patch(`${items(household)}/${added.id}`, { quantity: '2' }).expect(403);
    await viewer.delete(`${items(household)}/${added.id}`).expect(403);
    expect(await list(wife, household)).toEqual([added]);
  });

  it('are hidden from strangers, and personal ones from the household', async () => {
    const { id } = await add(wife, personal);
    for (const user of [husband, viewer, stranger]) {
      await user.get(`${items(personal)}?month=2026-11-01`).expect(404);
      await user.post(items(personal), rice).expect(404);
      await user.patch(`${items(personal)}/${id}`, { quantity: '9' }).expect(404);
      await user.delete(`${items(personal)}/${id}`).expect(404);
    }
    await stranger.get(`${items(household)}?month=2026-11-01`).expect(404);
    expect(await list(wife, personal)).toHaveLength(1);
  });

  it('cannot be reached through, or moved to, another ledger', async () => {
    const added = await add(wife, household);
    await wife.patch(`${items(personal)}/${added.id}`, { quantity: '2' }).expect(404);
    await wife.delete(`${items(personal)}/${added.id}`).expect(404);
    await wife.delete(`${items(personal)}/${randomUUID()}`).expect(404);
    await wife.delete(`${items(personal)}/not-a-uuid`).expect(404);
    await wife.patch(`${items(household)}/${added.id}`, { ledgerId: personal }).expect(200);
    expect(await list(wife, household)).toEqual([added]);
    expect(await list(wife, personal)).toEqual([]);
  });

  it('need a name, a real month, a tier, and a quantity and price we can store', async () => {
    const wrong = [
      { name: ' ' },
      { name: '\u200d' },
      { name: 'x'.repeat(61) },
      { month: '2026-11-02' },
      { tier: 'NEED' },
      { excess: undefined },
      ...['0', '0.00', '-1', '1e3', '', '.5', 'x', '1'.repeat(40)].map((quantity) => ({
        quantity,
      })),
      { quantity: 2 },
      { unitPriceMinor: -1 },
      { unitPriceMinor: 0.5 },
      { unitPriceMinor: MAX + 1 },
    ];
    for (const w of wrong) await wife.post(items(personal), { ...rice, ...w }).expect(400);
    await wife.get(items(personal)).expect(400);
    await wife.get(`${items(personal)}?month=2026-11-02`).expect(400);
    const { id } = await add(wife, personal);
    for (const w of [{ quantity: '0' }, { unitPriceMinor: -1 }]) {
      await wife.patch(`${items(personal)}/${id}`, w).expect(400);
    }
  });

  it('cannot cost more in total than we can store', async () => {
    await add(wife, personal, { ...rice, quantity: '1', unitPriceMinor: MAX });
    const tooMuch = { ...rice, quantity: '1.01', unitPriceMinor: MAX };
    await wife.post(items(personal), tooMuch).expect(400).expect(code('plan_total_too_large'));
    const { id } = await add(wife, personal);
    await wife
      .patch(`${items(personal)}/${id}`, { unitPriceMinor: MAX })
      .expect(400)
      .expect(code('plan_total_too_large'));
  });
});

describe('verdicts', () => {
  const answers = { halal: true, risk: true, excess: false };
  const necessity = { tier: 'necessity', answers };
  const verdict = (ledgerId: string, key: string) =>
    `/ledgers/${ledgerId}/verdicts/${encodeURIComponent(key)}`;

  it('are remembered for every spelling of a name', async () => {
    await husband.get(verdict(household, 'চাল')).expect(404).expect(code('verdict_not_found'));
    await husband.put(verdict(household, 'চাল'), necessity).expect(200);
    for (const spelling of ['চাল', ' চাল', 'চা\u200dল']) {
      const res = await wife.get(verdict(household, spelling)).expect(200);
      expect(VerdictSchema.strict().parse(res.body)).toEqual({
        itemKey: 'চাল',
        tier: 'necessity',
        answers,
        overrideReason: null,
      });
    }
  });

  it('are replaced by the next one, also under another spelling', async () => {
    await wife
      .put(verdict(household, 'Tea / Coffee'), { ...necessity, overrideReason: ' guests ' })
      .expect(200);
    const want = { tier: 'want', answers: { ...answers, risk: false, hardship: false } };
    const res = await husband.put(verdict(household, ' tea  / COFFEE'), want).expect(200);
    const saved = { itemKey: 'tea / coffee', ...want, overrideReason: null };
    expect(VerdictSchema.strict().parse(res.body)).toEqual(saved);
    expect((await wife.get(verdict(household, 'tea / coffee')).expect(200)).body).toEqual(saved);
    expect(await db.verdict.count({ where: { ledgerId: household } })).toBe(1);
  });

  it('belong to one ledger', async () => {
    await wife.put(verdict(personal, 'gift'), necessity).expect(200);
    await wife.get(verdict(household, 'gift')).expect(404).expect(code('verdict_not_found'));
    for (const user of [husband, viewer, stranger]) {
      await user.get(verdict(personal, 'gift')).expect(404).expect(code('ledger_not_found'));
      await user.put(verdict(personal, 'gift'), necessity).expect(404);
    }
  });

  it('are read but not changed by a viewer', async () => {
    await viewer.put(verdict(household, 'rice'), necessity).expect(403);
    await husband.put(verdict(household, 'rice'), necessity).expect(200);
    await viewer.get(verdict(household, 'rice')).expect(200);
  });

  it('are never kept for something that is not halal, or half answered', async () => {
    for (const w of [
      { answers: { ...answers, halal: false } },
      { answers: {} },
      { answers: { halal: true, risk: 'yes' } },
      { answers: { halal: true, risk: true } },
      { tier: 'want', answers: { halal: true, risk: false, excess: false } },
      // Another tier than the answers give, without a reason.
      { tier: 'want' },
      { tier: 'luxury' },
      { overrideReason: ' ' },
      { overrideReason: 'x'.repeat(501) },
    ]) {
      await wife.put(verdict(household, 'x'), { ...necessity, ...w }).expect(400);
    }
    await wife
      .put(verdict(household, 'y'), { ...necessity, tier: 'want', overrideReason: 'guests' })
      .expect(200);
    await db.verdict.deleteMany({ where: { ledgerId: household } });
    await wife.put(verdict(household, ' \u200d '), necessity).expect(400);
    await wife.put(verdict(household, 'x'.repeat(201)), necessity).expect(400);
    expect(await db.verdict.count({ where: { ledgerId: household } })).toBe(0);
  });
});

describe('the database', () => {
  it('keeps no verdict without its answers', async () => {
    await expect(
      db.$executeRaw`INSERT INTO "verdict" ("ledger_id", "item_key", "tier", "updated_at")
        VALUES (${personal}::uuid, 'x', 'NEED', now())`,
    ).rejects.toThrow(/answers/);
  });

  it('keeps plan items to first days, positive quantities and prices from zero', async () => {
    const item = {
      ledgerId: personal,
      month: new Date('2026-11-01T00:00:00Z'),
      name: 'x',
      itemKey: 'x',
      quantity: '1',
      unitPriceMinor: 1,
      tier: 'NEED' as const,
    };
    const bad = [
      [{ month: new Date('2026-11-15T00:00:00Z') }, /plan_item_first_day/],
      [{ quantity: '0' }, /plan_item_quantity/],
      [{ unitPriceMinor: -1 }, /plan_item_unit_price/],
    ] as const;
    for (const [wrong, constraint] of bad) {
      await expect(db.planItem.create({ data: { ...item, ...wrong } })).rejects.toThrow(constraint);
    }
  });
});
