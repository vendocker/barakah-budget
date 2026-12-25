import { type Sector, SectorSchema } from '@barakah/shared';
import type { INestApplication } from '@nestjs/common';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { Clock } from '../src/common/clock.js';
import type { PrismaClient } from '../src/generated/prisma/client.js';
import { createHousehold, registerNew, type TestUser, testDb } from './helpers.js';
import { createTestApp } from './setup-e2e.js';

// Ports the close cases of dev-taki's supabase/tests/0004_savings.test.sql.
let app: INestApplication;
let db: PrismaClient;
let wife: TestUser;
let husband: TestUser;
let viewer: TestUser;
let stranger: TestUser;
/** The wife's personal ledger. */
let personal: string;
let household: string;

const code = (value: string) => (res: { body: { code?: string } }) =>
  expect(res.body.code).toBe(value);
const date = (day: string) => new Date(`${day}T00:00:00Z`);
const clockAt = (time: string) =>
  vi.spyOn(app.get(Clock), 'now').mockImplementation(() => new Date(time));

beforeAll(async () => {
  app = await createTestApp();
  db = testDb();
});

afterAll(async () => {
  await app?.close();
  await db?.$disconnect();
});

beforeEach(async () => {
  clockAt('2026-11-15T06:00:00Z');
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
afterEach(() => {
  vi.restoreAllMocks();
});

type Entry = { sectorId: string; amountMinor: number; note?: string };
const close = (user: TestUser, ledgerId: string, month: string, entries: Entry[] = []) =>
  user.post(`/ledgers/${ledgerId}/months/${month}/close`, { entries });
const closes = async (user: TestUser, ledgerId: string) =>
  (await user.get(`/ledgers/${ledgerId}/month-closes`).expect(200)).body as string[];
const sectorOf = async (ledgerId: string, kind: Sector['kind']): Promise<Sector> => {
  const { body } = await wife.get(`/ledgers/${ledgerId}/sectors`).expect(200);
  const found = SectorSchema.array()
    .parse(body)
    .find((s) => s.kind === kind);
  if (!found) throw new Error(`no ${kind} sector`);
  return found;
};
const balance = async (ledgerId: string, kind: Sector['kind']) =>
  (await sectorOf(ledgerId, kind)).balanceMinor;
/** [sector, paisa] of everything written into the ledger's sectors. */
const entriesOf = async (ledgerId: string) =>
  (
    await db.sectorEntry.findMany({
      where: { sector: { ledgerId } },
      orderBy: { amountMinor: 'desc' },
    })
  ).map((e) => [e.sectorId, Number(e.amountMinor)]);
const nothingWritten = async (ledgerId: string) => {
  expect(await db.monthClose.count({ where: { ledgerId } })).toBe(0);
  expect(await entriesOf(ledgerId)).toEqual([]);
};

describe('closing a month', () => {
  it('puts what was saved into the sectors, with who did it, and records the close', async () => {
    const [em, sa, un] = await Promise.all([
      sectorOf(household, 'emergency'),
      sectorOf(household, 'sadaqah'),
      sectorOf(household, 'unallocated'),
    ]);
    await db.sectorEntry.create({
      data: { sectorId: em.id, month: date('2026-09-01'), amountMinor: 45_000 },
    });
    await close(husband, household, '2026-10-01', [
      { sectorId: em.id, amountMinor: 40_000 },
      { sectorId: sa.id, amountMinor: 10_000, note: ' split ' },
      { sectorId: un.id, amountMinor: 150, note: ' ' },
    ]).expect(204);

    expect(await balance(household, 'emergency')).toBe(85_000);
    expect(await balance(household, 'sadaqah')).toBe(10_000);
    expect(await closes(viewer, household)).toEqual(['2026-10-01']);
    const written = await db.sectorEntry.findMany({
      where: { sectorId: { in: [sa.id, un.id] } },
      orderBy: { amountMinor: 'desc' },
    });
    expect(written).toMatchObject([
      { note: 'split', createdById: husband.id, month: date('2026-10-01') },
      { note: null, createdById: husband.id },
    ]);
    expect(await db.monthClose.findFirst({ where: { ledgerId: household } })).toMatchObject({
      month: date('2026-10-01'),
      closedById: husband.id,
    });
  });

  it('works without anything to put away', async () => {
    await close(wife, personal, '2026-10-01').expect(204);
    expect(await closes(wife, personal)).toEqual(['2026-10-01']);
    expect(await entriesOf(personal)).toEqual([]);
  });

  it('happens once per month and ledger', async () => {
    const { id } = await sectorOf(household, 'emergency');
    await close(wife, household, '2026-10-01', [{ sectorId: id, amountMinor: 500 }]).expect(204);
    await close(husband, household, '2026-10-01', [{ sectorId: id, amountMinor: 900 }])
      .expect(409)
      .expect(code('month_already_closed'));
    expect(await entriesOf(household)).toEqual([[id, 500]]);
    await close(wife, household, '2026-09-01').expect(204);
    await close(wife, personal, '2026-10-01').expect(204);
    expect(await closes(wife, household)).toEqual(['2026-09-01', '2026-10-01']);
  });

  it('happens once when two partners confirm at the same moment', async () => {
    const { id } = await sectorOf(household, 'emergency');
    for (const month of ['2026-06-01', '2026-07-01', '2026-08-01', '2026-09-01']) {
      const answers = await Promise.all(
        [wife, husband, wife].map((user) =>
          close(user, household, month, [{ sectorId: id, amountMinor: 700 }]),
        ),
      );
      expect(answers.map((a) => a.status).sort()).toEqual([204, 409, 409]);
      for (const { status, body } of answers) {
        if (status === 409) expect((body as { code: string }).code).toBe('month_already_closed');
      }
    }
    expect(await balance(household, 'emergency')).toBe(4 * 700);
  });

  it('is only for a month that has ended on the clock of who closes it', async () => {
    clockAt('2026-11-30T17:59:00Z');
    await close(wife, household, '2026-11-01').expect(400).expect(code('month_not_ended'));
    await close(wife, household, '2999-01-01').expect(400).expect(code('month_not_ended'));
    await nothingWritten(household);
    clockAt('2026-11-30T18:00:00Z');
    await close(wife, household, '2026-11-01').expect(204);
  });

  it('follows the time zone of each partner', async () => {
    await db.user.update({ where: { id: wife.id }, data: { timezone: 'America/New_York' } });
    // 1 December in Dhaka, still 30 November in New York.
    clockAt('2026-11-30T20:00:00Z');
    await close(wife, household, '2026-11-01').expect(400).expect(code('month_not_ended'));
    await close(husband, household, '2026-11-01').expect(204);
  });

  it('needs the first day of a month', async () => {
    for (const month of ['2026-10-15', '2026-13-01', 'junk']) {
      await close(wife, household, month).expect(400).expect(code('month_not_first'));
    }
    await nothingWritten(household);
  });

  it('is refused as a whole for an amount that is not above zero', async () => {
    const { id } = await sectorOf(household, 'emergency');
    for (const amountMinor of [0, -500]) {
      await close(wife, household, '2026-10-01', [
        { sectorId: id, amountMinor: 1_000 },
        { sectorId: id, amountMinor },
      ])
        .expect(400)
        .expect(code('allocation_not_positive'));
    }
    await nothingWritten(household);
  });

  it('is refused for a body that is no allocation', async () => {
    const { id } = await sectorOf(household, 'emergency');
    for (const body of [
      {},
      { entries: {} },
      { entries: [{ sectorId: 'x', amountMinor: 5 }] },
      { entries: [{ sectorId: id, amountMinor: 0.5 }] },
      { entries: [{ sectorId: id, amountMinor: 1_000_000_000_000 }] },
      { entries: [{ sectorId: id }] },
    ]) {
      await wife.post(`/ledgers/${household}/months/2026-10-01/close`, body).expect(400);
    }
    await nothingWritten(household);
  });

  it('is refused as a whole for a sector of another ledger', async () => {
    const [own, foreign] = await Promise.all([
      sectorOf(household, 'emergency'),
      sectorOf(personal, 'emergency'),
    ]);
    await close(wife, household, '2026-10-01', [
      { sectorId: own.id, amountMinor: 1_000 },
      { sectorId: foreign.id, amountMinor: 500 },
    ])
      .expect(403)
      .expect(code('sector_not_in_ledger'));
    await nothingWritten(household);
    await nothingWritten(personal);
  });
});

describe('a sector deleted meanwhile', () => {
  it('refuses the whole close, and the month can still be closed', async () => {
    const [goal, em] = await Promise.all([
      sectorOf(household, 'goal'),
      sectorOf(household, 'emergency'),
    ]);
    await husband.delete(`/ledgers/${household}/sectors/${goal.id}`).expect(204);
    await close(wife, household, '2026-10-01', [
      { sectorId: em.id, amountMinor: 1_000 },
      { sectorId: goal.id, amountMinor: 500 },
    ])
      .expect(403)
      .expect(code('sector_not_in_ledger'));
    await nothingWritten(household);
    await close(wife, household, '2026-10-01', [{ sectorId: em.id, amountMinor: 1_500 }]).expect(
      204,
    );
  });

  it('never takes the money of a close at the same moment with it', async () => {
    for (const month of ['2026-04-01', '2026-05-01', '2026-06-01', '2026-07-01', '2026-08-01']) {
      const { body } = await wife
        .post(`/ledgers/${household}/sectors`, { name: 'Trip', kind: 'custom' })
        .expect(201);
      const { id } = body as Sector;
      const [closed, deleted] = await Promise.all([
        close(wife, household, month, [{ sectorId: id, amountMinor: 500 }]),
        husband.delete(`/ledgers/${household}/sectors/${id}`),
      ]);
      const done = closed.status === 204;
      expect([closed.status, deleted.status]).toEqual(done ? [204, 409] : [403, 204]);
      expect((await closes(wife, household)).includes(month)).toBe(done);
      expect(await db.sectorEntry.count({ where: { sectorId: id } })).toBe(done ? 1 : 0);
    }
  });
});

it('leaves the money where it is when an expense is added to a closed month', async () => {
  const { id } = await sectorOf(personal, 'emergency');
  await db.month.create({ data: { ledgerId: personal, month: date('2026-10-01') } });
  await close(wife, personal, '2026-10-01', [{ sectorId: id, amountMinor: 5_000 }]).expect(204);
  await wife
    .post(`/ledgers/${personal}/expenses`, {
      id: crypto.randomUUID(),
      name: 'Rice',
      spentOn: '2026-10-20',
      amountMinor: 2_000,
      paymentMethod: 'cash',
      planItemId: null,
      tier: 'necessity',
    })
    .expect(201);
  const { body } = await wife.get(`/ledgers/${personal}/months/2026-10-01`).expect(200);
  expect(body.status.saved).toBe(-2_000);
  expect(await entriesOf(personal)).toEqual([[id, 5_000]]);
  expect(await closes(wife, personal)).toEqual(['2026-10-01']);
});

describe('the months of a ledger', () => {
  it('are those someone opened, oldest first', async () => {
    const months = `/ledgers/${household}/months`;
    expect((await wife.get(months).expect(200)).body).toEqual([]);
    for (const month of ['2026-10-01', '2026-08-01']) {
      await db.month.create({ data: { ledgerId: household, month: date(month) } });
    }
    expect((await viewer.get(months).expect(200)).body).toEqual(['2026-08-01', '2026-10-01']);
  });
});

describe('access', () => {
  it('lets a viewer read but not close', async () => {
    await viewer.get(`/ledgers/${household}/months`).expect(200);
    await viewer.get(`/ledgers/${household}/month-closes`).expect(200);
    await close(viewer, household, '2026-10-01').expect(403).expect(code('read_only'));
    await nothingWritten(household);
  });

  it('hides a personal ledger from the household, and both from strangers', async () => {
    for (const [user, ledgerId] of [
      [husband, personal],
      [stranger, personal],
      [stranger, household],
    ] as const) {
      await user.get(`/ledgers/${ledgerId}/months`).expect(404);
      await user.get(`/ledgers/${ledgerId}/month-closes`).expect(404);
      await close(user, ledgerId, '2026-10-01').expect(404).expect(code('ledger_not_found'));
    }
    await nothingWritten(personal);
  });
});

describe('the database', () => {
  it('keeps one close per month, on its first day', async () => {
    const add = (month: string) =>
      db.monthClose.create({ data: { ledgerId: personal, month: date(month) } });
    await add('2026-10-01');
    await expect(add('2026-10-01')).rejects.toMatchObject({ code: 'P2002' });
    await expect(add('2026-10-02')).rejects.toThrow(/month_close_first_day/);
  });

  it('keeps the close when the account of who closed is deleted', async () => {
    await close(husband, household, '2026-10-01').expect(204);
    await db.user.delete({ where: { id: husband.id } });
    expect(await closes(wife, household)).toEqual(['2026-10-01']);
  });
});
