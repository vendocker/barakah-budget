import { randomUUID } from 'node:crypto';
import { readdirSync, readFileSync } from 'node:fs';
import { AverageSpentSchema, type Sector, SectorSchema } from '@barakah/shared';
import type { INestApplication } from '@nestjs/common';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import type { PrismaClient } from '../src/generated/prisma/client.js';
import { createHousehold, registerNew, type TestUser, testDb } from './helpers.js';
import { createTestApp } from './setup-e2e.js';

// Ports dev-taki's supabase/tests/0004_savings.test.sql, without the month close (plan 09).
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

const sectors = (ledgerId: string) => `/ledgers/${ledgerId}/sectors`;
const splits = (ledgerId: string) => `/ledgers/${ledgerId}/sector-splits`;
const withdraw = (ledgerId: string) => `/ledgers/${ledgerId}/sector-entries/withdraw`;
const move = (ledgerId: string) => `/ledgers/${ledgerId}/sector-entries/move`;
const newIds = () => ({ outId: randomUUID(), inId: randomUUID() });
const month = '2026-11-01';

const list = async (user: TestUser, ledgerId: string): Promise<Sector[]> =>
  SectorSchema.strict()
    .array()
    .parse((await user.get(sectors(ledgerId)).expect(200)).body);
const byKind = async (user: TestUser, ledgerId: string, kind: Sector['kind']): Promise<Sector> => {
  const found = (await list(user, ledgerId)).find((s) => s.kind === kind);
  if (!found) throw new Error(`no ${kind} sector`);
  return found;
};
const deposit = (sectorId: string, amountMinor: number) =>
  db.sectorEntry.create({
    data: { sectorId, month: new Date(`${month}T00:00:00Z`), amountMinor },
  });
/** [kind, percent, fixed amount] of each sector. */
const splitsOf = async (user: TestUser, ledgerId: string) =>
  (await list(user, ledgerId)).map((s) => [s.kind, s.splitPercent, s.splitAmountMinor]);

const DEFAULTS = [
  ['জরুরি তহবিল', 'emergency', 40, 1],
  ['সদকা', 'sadaqah', 10, 2],
  ['হালাল বিনিয়োগ', 'investment', 30, 3],
  ['লক্ষ্য', 'goal', 20, 4],
  ['অবণ্টিত', 'unallocated', null, 5],
];
const summary = (all: Sector[]) => all.map((s) => [s.name, s.kind, s.splitPercent, s.sort]);

describe('default sectors', () => {
  it('come with a new personal ledger and a new household', async () => {
    const all = await list(wife, personal);
    expect(summary(all)).toEqual(DEFAULTS);
    expect(all.every((s) => s.balanceMinor === 0 && s.targetMinor === null)).toBe(true);

    const res = await stranger.post('/households', { name: 'New' }).expect(201);
    const { ledgerId } = res.body as { ledgerId: string };
    expect(summary(await list(stranger, ledgerId))).toEqual(DEFAULTS);
  });

  it('were given by the migration to the ledgers from before it, once', async () => {
    const folder = readdirSync('prisma/migrations').find((f) => f.endsWith('_savings_sectors'));
    const sql = readFileSync(`prisma/migrations/${folder}/migration.sql`, 'utf8');
    const backfill = /^INSERT INTO "savings_sector"[^;]+;/m.exec(sql)?.[0] as string;
    await db.savingsSector.deleteMany({ where: { ledgerId: personal } });
    await db.$executeRawUnsafe(backfill);
    await db.$executeRawUnsafe(backfill);
    expect(summary(await list(wife, personal))).toEqual(DEFAULTS);
  });
});

describe('a ledger without sectors, made by the version before them', () => {
  beforeEach(async () => {
    await db.savingsSector.deleteMany({ where: { ledgerId: household } });
  });

  it('gets the default ones when a partner looks, once', async () => {
    const seen = await Promise.all([
      list(wife, household),
      list(husband, household),
      list(wife, household),
    ]);
    for (const all of seen) expect(summary(all)).toEqual(DEFAULTS);
    expect(await db.savingsSector.count({ where: { ledgerId: household } })).toBe(5);
  });

  it('is not changed by a viewer looking at it', async () => {
    expect(await list(viewer, household)).toEqual([]);
    expect(await db.savingsSector.count({ where: { ledgerId: household } })).toBe(0);
  });
});

describe('sectors', () => {
  it('have a balance: what was put in minus what was taken out', async () => {
    const { id } = await byKind(wife, personal, 'emergency');
    await deposit(id, 10_000);
    await deposit(id, -3_000);
    expect((await byKind(wife, personal, 'emergency')).balanceMinor).toBe(7_000);
    expect((await byKind(wife, personal, 'unallocated')).balanceMinor).toBe(0);
  });

  it('can be added by a partner, without a split', async () => {
    const res = await husband
      .post(sectors(household), {
        name: ' Hajj ',
        kind: 'custom',
        splitPercent: 90,
        ledgerId: personal,
      })
      .expect(201);
    const added = SectorSchema.strict().parse(res.body);
    expect(added).toMatchObject({
      name: 'Hajj',
      kind: 'custom',
      sort: 100,
      splitPercent: null,
      splitAmountMinor: null,
      targetMinor: null,
      balanceMinor: 0,
    });
    expect((await list(wife, household)).at(-1)).toEqual(added);
  });

  it('are added only as a named custom sector or the family', async () => {
    for (const body of [
      { name: ' ', kind: 'custom' },
      { kind: 'custom' },
      { name: 'x'.repeat(61), kind: 'custom' },
      { name: 'Another', kind: 'unallocated' },
      { name: 'Another', kind: 'emergency' },
      {},
    ]) {
      await wife.post(sectors(personal), body).expect(400);
    }
    expect(await list(wife, personal)).toHaveLength(5);
  });

  it('have one family at most, under its seeded name', async () => {
    const res = await wife.post(sectors(personal), { name: 'Family', kind: 'family' }).expect(201);
    expect(res.body).toMatchObject({ name: 'পরিবার', kind: 'family', sort: 6 });
    await wife
      .post(sectors(personal), { name: 'Family', kind: 'family' })
      .expect(409)
      .expect(code('family_exists'));
    // Another ledger has its own.
    await wife.post(sectors(household), { kind: 'family' }).expect(201);
  });

  it('change in name, target and order, and nothing else', async () => {
    const before = await byKind(wife, personal, 'emergency');
    await deposit(before.id, 500);
    const res = await wife
      .patch(`${sectors(personal)}/${before.id}`, {
        name: ' আপদকালীন ',
        targetMinor: 6_000_000,
        sort: 9,
        kind: 'custom',
        ledgerId: household,
        splitPercent: 45,
      })
      .expect(200);
    const changed = {
      ...before,
      name: 'আপদকালীন',
      targetMinor: 6_000_000,
      sort: 9,
      balanceMinor: 500,
    };
    expect(SectorSchema.strict().parse(res.body)).toEqual(changed);
    expect(await byKind(wife, personal, 'emergency')).toEqual(changed);

    await wife.patch(`${sectors(personal)}/${before.id}`, { targetMinor: null }).expect(200);
    expect(await byKind(wife, personal, 'emergency')).toEqual({ ...changed, targetMinor: null });
    for (const wrong of [{ name: ' ' }, { targetMinor: -1 }, { targetMinor: MAX + 1 }]) {
      await wife.patch(`${sectors(personal)}/${before.id}`, wrong).expect(400);
    }
  });

  it('are deleted only without money, down to the last taka', async () => {
    const { id } = await byKind(wife, personal, 'emergency');
    const path = `${sectors(personal)}/${id}`;
    await deposit(id, 100);
    await wife.delete(path).expect(409).expect(code('sector_has_money'));
    await wife
      .post(withdraw(personal), { id: randomUUID(), sectorId: id, month, amountMinor: 100 })
      .expect(204);
    await wife.delete(path).expect(204);
    await wife.delete(path).expect(404).expect(code('sector_not_found'));
    expect(await db.sectorEntry.count({ where: { sectorId: id } })).toBe(0);
  });

  it('are never deleted together with money that comes in at the same moment', async () => {
    const from = await byKind(wife, household, 'unallocated');
    await deposit(from.id, 100_000);
    for (let i = 0; i < 8; i++) {
      const { body } = await wife
        .post(sectors(household), { name: `Trip ${i}`, kind: 'custom' })
        .expect(201);
      const [moved, deleted] = await Promise.all([
        wife.post(move(household), {
          ...newIds(),
          fromId: from.id,
          toId: body.id,
          month,
          amountMinor: 100,
        }),
        husband.delete(`${sectors(household)}/${body.id}`),
      ]);
      expect([
        [204, 409],
        [404, 204],
      ]).toContainEqual([moved.status, deleted.status]);
    }
    const all = await list(wife, household);
    expect(all.reduce((sum, x) => sum + x.balanceMinor, 0)).toBe(100_000);
  });

  it('always include the unallocated one', async () => {
    const { id } = await byKind(wife, personal, 'unallocated');
    await wife
      .delete(`${sectors(personal)}/${id}`)
      .expect(400)
      .expect(code('sector_required'));
  });

  it('cannot be reached through another ledger', async () => {
    const { id } = await byKind(wife, household, 'goal');
    for (const wrong of [id, randomUUID(), 'not-a-uuid']) {
      await wife.patch(`${sectors(personal)}/${wrong}`, { name: 'x' }).expect(404);
      await wife.delete(`${sectors(personal)}/${wrong}`).expect(404);
    }
    expect((await byKind(wife, household, 'goal')).name).toBe('লক্ষ্য');
  });
});

describe('the monthly split', () => {
  it('is a percent or a fixed amount per sector; the others keep theirs', async () => {
    const em = await byKind(wife, personal, 'emergency');
    const goal = await byKind(wife, personal, 'goal');
    await wife
      .put(splits(personal), [
        { sectorId: em.id, percent: 33.33 },
        { sectorId: goal.id, amountMinor: 300_000 },
      ])
      .expect(204);
    expect(await splitsOf(wife, personal)).toEqual([
      ['emergency', 33.33, null],
      ['sadaqah', 10, null],
      ['investment', 30, null],
      ['goal', null, 300_000],
      ['unallocated', null, null],
    ]);
    // Neither one takes it out of the split.
    await wife.put(splits(personal), [{ sectorId: goal.id }]).expect(204);
    expect((await byKind(wife, personal, 'goal')).splitAmountMinor).toBeNull();
  });

  it('is refused as a whole above 100%', async () => {
    const before = await splitsOf(wife, personal);
    const em = await byKind(wife, personal, 'emergency');
    const goal = await byKind(wife, personal, 'goal');
    await wife
      .put(splits(personal), [
        { sectorId: goal.id, percent: 0 },
        { sectorId: em.id, percent: 60.01 },
      ])
      .expect(400)
      .expect(code('split_over_100'));
    expect(await splitsOf(wife, personal)).toEqual(before);
    await wife
      .put(splits(personal), [
        { sectorId: goal.id, percent: 0 },
        { sectorId: em.id, percent: 60 },
      ])
      .expect(204);
  });

  it('stays within 100% when two partners change it at once', async () => {
    const em = await byKind(wife, household, 'emergency');
    const goal = await byKind(wife, household, 'goal');
    await wife
      .put(splits(household), [
        { sectorId: em.id, percent: 0 },
        { sectorId: goal.id, percent: 0 },
      ])
      .expect(204);
    // 40 is taken by the others: either 50 fits, both do not.
    const results = await Promise.all([
      wife.put(splits(household), [{ sectorId: em.id, percent: 50 }]),
      husband.put(splits(household), [{ sectorId: goal.id, percent: 50 }]),
    ]);
    expect(results.map((r) => r.status).sort()).toEqual([204, 400]);
  });

  it('is refused as a whole for a sector that is not of this ledger, or unallocated', async () => {
    const before = await splitsOf(wife, personal);
    const em = await byKind(wife, personal, 'emergency');
    const foreign = await byKind(wife, household, 'emergency');
    const unallocated = await byKind(wife, personal, 'unallocated');
    for (const sectorId of [foreign.id, unallocated.id, randomUUID()]) {
      await wife
        .put(splits(personal), [
          { sectorId: em.id, percent: 1 },
          { sectorId, percent: 1 },
        ])
        .expect(403)
        .expect(code('sector_cannot_split'));
    }
    expect(await splitsOf(wife, personal)).toEqual(before);
    // Clearing what it never has is fine.
    await wife.put(splits(personal), [{ sectorId: unallocated.id }]).expect(204);
  });

  it('needs percents from 0 to 100 and amounts we can store, never both', async () => {
    const { id: sectorId } = await byKind(wife, personal, 'emergency');
    for (const wrong of [
      { percent: 10, amountMinor: 500 },
      { percent: -1 },
      { percent: 101 },
      { percent: '10' },
      { amountMinor: -1 },
      { amountMinor: 0.5 },
      { amountMinor: MAX + 1 },
    ]) {
      await wife.put(splits(personal), [{ sectorId, ...wrong }]).expect(400);
    }
    await wife.put(splits(personal), [{ sectorId: 'x', percent: 1 }]).expect(400);
    await wife.put(splits(personal), { sectorId, percent: 1 }).expect(400);
  });

  it('is the Sunnah template after its two calls, however often they are made', async () => {
    const family = (await wife.post(sectors(personal), { kind: 'family' }).expect(201))
      .body as Sector;
    const thirds = { family: 33.33, sadaqah: 33.33, investment: 33.34 } as Record<string, number>;
    for (let i = 0; i < 2; i++) {
      const all = await list(wife, personal);
      expect(all.filter((s) => s.kind === 'family').map((s) => s.id)).toEqual([family.id]);
      const body = all
        .filter((s) => s.kind !== 'unallocated')
        .map((s) => ({ sectorId: s.id, percent: thirds[s.kind] ?? 0 }));
      await wife.put(splits(personal), body).expect(204);
      expect(await splitsOf(wife, personal)).toEqual([
        ['emergency', 0, null],
        ['sadaqah', 33.33, null],
        ['investment', 33.34, null],
        ['goal', 0, null],
        ['unallocated', null, null],
        ['family', 33.33, null],
      ]);
    }
  });
});

describe('entries', () => {
  it('take money out, with a note and who did it', async () => {
    const { id } = await byKind(husband, household, 'emergency');
    await deposit(id, 50_000);
    await husband
      .post(withdraw(household), {
        id: randomUUID(),
        sectorId: id,
        month,
        amountMinor: 5_000,
        note: ' repair ',
      })
      .expect(204);
    expect((await byKind(viewer, household, 'emergency')).balanceMinor).toBe(45_000);
    expect(
      await db.sectorEntry.findMany({ where: { sectorId: id, amountMinor: { lt: 0 } } }),
    ).toMatchObject([
      {
        amountMinor: -5_000n,
        note: 'repair',
        createdById: husband.id,
        month: new Date('2026-11-01T00:00:00Z'),
      },
    ]);
  });

  it('move money between two sectors', async () => {
    const from = await byKind(wife, personal, 'unallocated');
    const to = await byKind(wife, personal, 'goal');
    await deposit(from.id, 80_000);
    await wife
      .post(move(personal), {
        ...newIds(),
        fromId: from.id,
        toId: to.id,
        month,
        amountMinor: 50_000,
      })
      .expect(204);
    expect((await byKind(wife, personal, 'unallocated')).balanceMinor).toBe(30_000);
    expect((await byKind(wife, personal, 'goal')).balanceMinor).toBe(50_000);
  });

  it('are written on both sides or on neither', async () => {
    const own = await byKind(wife, personal, 'emergency');
    const foreign = await byKind(wife, household, 'emergency');
    await deposit(own.id, 1_000);
    await deposit(foreign.id, 1_000);
    for (const [fromId, toId] of [
      [own.id, foreign.id],
      [foreign.id, own.id],
      [own.id, randomUUID()],
    ]) {
      await wife
        .post(move(personal), { ...newIds(), fromId, toId, month, amountMinor: 500 })
        .expect(404)
        .expect(code('sector_not_found'));
    }
    await wife
      .post(withdraw(personal), { id: randomUUID(), sectorId: foreign.id, month, amountMinor: 500 })
      .expect(404)
      .expect(code('sector_not_found'));
    expect((await byKind(wife, personal, 'emergency')).balanceMinor).toBe(1_000);
    expect((await byKind(wife, household, 'emergency')).balanceMinor).toBe(1_000);
  });

  it('need an amount above zero, a real month and two different sectors', async () => {
    const { id: sectorId } = await byKind(wife, personal, 'emergency');
    const { id: toId } = await byKind(wife, personal, 'goal');
    const good = { month, amountMinor: 100 };
    for (const wrong of [
      { amountMinor: 0 },
      { amountMinor: -5 },
      { amountMinor: 0.5 },
      { amountMinor: MAX + 1 },
      { month: '2026-11-15' },
      { month: '2019-12-01' },
      { month: '2099-01-01' },
      { note: 'a\u0000b' },
      { note: 'x'.repeat(501) },
    ]) {
      await wife
        .post(withdraw(personal), { id: randomUUID(), sectorId, ...good, ...wrong })
        .expect(400);
      await wife
        .post(move(personal), { ...newIds(), fromId: sectorId, toId, ...good, ...wrong })
        .expect(400);
    }
    await wife.post(move(personal), { ...newIds(), fromId: toId, toId, ...good }).expect(400);
    expect(await db.sectorEntry.count({ where: { sectorId } })).toBe(0);
  });

  it('are written once, however often the same request is sent', async () => {
    const from = await byKind(wife, household, 'emergency');
    const to = await byKind(wife, household, 'goal');
    await deposit(from.id, 10_000);
    const out = { id: randomUUID(), sectorId: from.id, month, amountMinor: 1_000, note: 'x' };
    const between = { ...newIds(), fromId: from.id, toId: to.id, month, amountMinor: 2_000 };
    for (const [path, body] of [
      [withdraw(household), out],
      [move(household), between],
    ] as const) {
      const sent = await Promise.all([wife.post(path, body), wife.post(path, body)]);
      expect(sent.map((res) => res.status)).toEqual([204, 204]);
      await wife.post(path, body).expect(204);
    }
    expect((await byKind(wife, household, 'emergency')).balanceMinor).toBe(7_000);
    expect((await byKind(wife, household, 'goal')).balanceMinor).toBe(2_000);

    // The same ids for something else, or from someone else, are refused and change nothing.
    const custom = await byKind(wife, household, 'sadaqah');
    for (const [user, path, body] of [
      [husband, withdraw(household), out],
      [wife, withdraw(household), { ...out, amountMinor: 999 }],
      [wife, withdraw(household), { ...out, month: '2026-10-01' }],
      [wife, withdraw(household), { ...out, note: 'y' }],
      [wife, withdraw(household), { ...out, sectorId: to.id }],
      [wife, withdraw(household), { ...out, id: between.outId }],
      [husband, move(household), between],
      [wife, move(household), { ...between, amountMinor: 999 }],
      [wife, move(household), { ...between, toId: custom.id }],
      [wife, move(household), { ...between, outId: between.inId, inId: between.outId }],
      [wife, move(household), { ...between, inId: randomUUID() }],
      [wife, move(household), { ...between, outId: randomUUID() }],
    ] as const) {
      await user.post(path, body).expect(409).expect(code('id_taken'));
    }
    const twice = randomUUID();
    for (const inId of [twice, twice.toUpperCase()]) {
      await wife.post(move(household), { ...between, outId: twice, inId }).expect(400);
    }
    expect(await db.sectorEntry.count({ where: { sector: { ledgerId: household } } })).toBe(4);
  });

  it('can take a sector below zero; it stays until it is even', async () => {
    const { id } = await byKind(wife, household, 'goal');
    const from = await byKind(wife, household, 'unallocated');
    await deposit(id, 100);
    const take = (user: TestUser) =>
      user.post(withdraw(household), { id: randomUUID(), sectorId: id, month, amountMinor: 100 });
    expect((await Promise.all([take(wife), take(husband)])).map((r) => r.status)).toEqual([
      204, 204,
    ]);
    expect((await byKind(wife, household, 'goal')).balanceMinor).toBe(-100);
    await wife
      .delete(`${sectors(household)}/${id}`)
      .expect(409)
      .expect(code('sector_has_money'));
    await wife
      .post(move(household), {
        ...newIds(),
        fromId: from.id,
        toId: id,
        month,
        amountMinor: 100,
      })
      .expect(204);
    await wife.delete(`${sectors(household)}/${id}`).expect(204);
  });

  it('outlive the account of who wrote them', async () => {
    const { id } = await byKind(husband, household, 'emergency');
    await husband
      .post(withdraw(household), { id: randomUUID(), sectorId: id, month, amountMinor: 5 })
      .expect(204);
    await db.user.delete({ where: { id: husband.id } });
    expect(await db.sectorEntry.findMany({ where: { sectorId: id } })).toMatchObject([
      { createdById: null },
    ]);
  });
});

describe('average spending', () => {
  const average = async (ledgerId: string, m = month) =>
    AverageSpentSchema.strict().parse(
      (await wife.get(`/ledgers/${ledgerId}/average-spent?month=${m}`).expect(200)).body,
    ).averageMinor;
  const spend = (ledgerId: string, spentOn: string, amountMinor: number) =>
    db.expense.create({
      data: {
        ledgerId,
        spentOn: new Date(`${spentOn}T00:00:00Z`),
        name: 'Rice',
        itemKey: 'rice',
        amountMinor,
        paymentMethod: 'CASH',
        tier: 'NEED',
      },
    });

  it('is that of the months with spending among the three before', async () => {
    expect(await average(personal)).toBeNull();
    // This month is not over: it counts only while there is nothing before it.
    await spend(personal, '2026-11-30', 500);
    await spend(personal, '2026-12-01', 90_000);
    expect(await average(personal)).toBe(500);
    await spend(personal, '2026-07-31', 70_000);
    expect(await average(personal)).toBe(500);
    await spend(personal, '2026-08-01', 1_000);
    await spend(personal, '2026-08-31', 1_000);
    expect(await average(personal)).toBe(2_000);
    await spend(personal, '2026-10-31', 1_001);
    expect(await average(personal)).toBe(1_501);
    expect(await average(household)).toBeNull();
    // Money moved between their own ledgers is not spent.
    await db.transfer.create({
      data: {
        fromLedgerId: personal,
        toLedgerId: household,
        amountMinor: 50_000,
        transferredOn: new Date('2026-10-05T00:00:00Z'),
      },
    });
    expect(await average(personal)).toBe(1_501);
    expect(await average(household)).toBeNull();
  });

  it('is only for who can read the ledger, and for a real month', async () => {
    const path = (ledgerId: string) => `/ledgers/${ledgerId}/average-spent`;
    await viewer.get(`${path(household)}?month=${month}`).expect(200);
    await husband.get(`${path(personal)}?month=${month}`).expect(404);
    await wife.get(path(personal)).expect(400);
    await wife.get(`${path(personal)}?month=2026-11-02`).expect(400);
    await wife.get(`${path(personal)}?month=0001-01-01`).expect(400);
  });
});

describe('access', () => {
  const writes = async (user: TestUser, ledgerId: string, status: number) => {
    const all = await db.savingsSector.findMany({ where: { ledgerId } });
    const [a, b] = all.map((s) => s.id);
    await user.post(sectors(ledgerId), { name: 'x', kind: 'custom' }).expect(status);
    await user.patch(`${sectors(ledgerId)}/${a}`, { name: 'x' }).expect(status);
    await user.delete(`${sectors(ledgerId)}/${a}`).expect(status);
    await user.put(splits(ledgerId), [{ sectorId: a, percent: 1 }]).expect(status);
    await user
      .post(withdraw(ledgerId), { id: randomUUID(), sectorId: a, month, amountMinor: 5 })
      .expect(status);
    await user
      .post(move(ledgerId), { ...newIds(), fromId: a, toId: b, month, amountMinor: 5 })
      .expect(status);
    expect(await db.savingsSector.findMany({ where: { ledgerId } })).toEqual(all);
    expect(await db.sectorEntry.count({ where: { sector: { ledgerId } } })).toBe(0);
  };

  it('lets a viewer read a household but change nothing', async () => {
    expect(await list(viewer, household)).toHaveLength(5);
    await writes(viewer, household, 403);
  });

  it('hides a personal ledger from the household, and both from strangers', async () => {
    for (const user of [husband, viewer, stranger]) {
      await user.get(sectors(personal)).expect(404);
      await writes(user, personal, 404);
    }
    await stranger.get(sectors(household)).expect(404);
    await writes(stranger, household, 404);
  });
});

describe('the database', () => {
  it('keeps the rules of sectors and entries', async () => {
    const sector = { ledgerId: personal, name: 'x', kind: 'CUSTOM' as const };
    const badSectors = [
      [{ name: ' ' }, /savings_sector_name/],
      [{ targetMinor: -1 }, /savings_sector_target/],
      [{ splitPercent: 101 }, /savings_sector_split_percent/],
      [{ splitAmountMinor: -1 }, /savings_sector_split_amount/],
      [{ splitPercent: 1, splitAmountMinor: 1 }, /savings_sector_one_split/],
    ] as const;
    for (const [wrong, constraint] of badSectors) {
      await expect(db.savingsSector.create({ data: { ...sector, ...wrong } })).rejects.toThrow(
        constraint,
      );
    }
    await expect(
      db.savingsSector.create({ data: { ...sector, kind: 'UNALLOCATED' } }),
    ).rejects.toMatchObject({ code: 'P2002' });

    const { id } = await byKind(wife, personal, 'goal');
    await expect(deposit(id, 0)).rejects.toThrow(/sector_entry_amount/);
    await expect(
      db.sectorEntry.create({
        data: { sectorId: id, month: new Date('2026-11-15T00:00:00Z'), amountMinor: 5 },
      }),
    ).rejects.toThrow(/sector_entry_first_day/);
  });
});
