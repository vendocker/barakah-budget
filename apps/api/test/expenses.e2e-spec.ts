import { randomUUID } from 'node:crypto';
import { ExpenseSchema, TransferSideSchema, type Expense } from '@barakah/shared';
import type { INestApplication } from '@nestjs/common';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import type { PrismaClient } from '../src/generated/prisma/client.js';
import { createHousehold, registerNew, type TestUser, testDb } from './helpers.js';
import { createTestApp } from './setup-e2e.js';

let app: INestApplication;
let db: PrismaClient;
let owner: TestUser;
let partner: TestUser;
let viewer: TestUser;
let stranger: TestUser;
let personal: string;
let household: string;
let householdId: string;

const day = (date: string) => new Date(`${date}T00:00:00.000Z`);
const expense = {
  id: randomUUID(),
  spentOn: '2026-12-22',
  name: ' Rice ',
  amountMinor: 65000,
  paymentMethod: 'bkash',
  planItemId: null,
  tier: 'need',
};

beforeAll(async () => {
  vi.setSystemTime(new Date('2026-12-15T06:00:00Z'));
  app = await createTestApp();
  db = testDb();
});

afterAll(async () => {
  vi.useRealTimers();
  await app?.close();
  await db?.$disconnect();
});

beforeEach(async () => {
  expense.id = randomUUID();
  [owner, partner, viewer, stranger] = await Promise.all([
    registerNew(app, 'Amina'),
    registerNew(app, 'Karim'),
    registerNew(app, 'Mother'),
    registerNew(app, 'Outsider'),
  ]);
  personal = (await db.ledger.findUniqueOrThrow({ where: { ownerId: owner.id } })).id;
  ({ id: householdId, ledgerId: household } = await createHousehold(db, 'Home', [
    [owner, 'PARTNER'],
    [partner, 'PARTNER'],
    [viewer, 'VIEWER'],
  ]));
});

const add = async (user: TestUser, ledgerId: string, body: object = expense): Promise<Expense> =>
  ExpenseSchema.strict().parse(
    (await user.post(`/ledgers/${ledgerId}/expenses`, body).expect(201)).body,
  );

describe('expenses', () => {
  it('records the normalized name, paisa, payment method and author', async () => {
    const added = await add(owner, personal);
    expect(added).toMatchObject({
      spentOn: '2026-12-22',
      name: 'Rice',
      itemKey: 'rice',
      amountMinor: 65000,
      paymentMethod: 'bkash',
      planItemId: null,
      tier: 'need',
      createdBy: owner.id,
    });
    expect(
      (await owner.get(`/ledgers/${personal}/expenses?month=2026-12-01`).expect(200)).body,
    ).toEqual([added]);
  });

  it('keeps an expense when its linked plan item is deleted', async () => {
    const item = (
      await owner
        .post(`/ledgers/${personal}/plan-items`, {
          month: '2026-12-01',
          name: 'Rice',
          quantity: '1',
          unitPriceMinor: 10000,
          tier: 'need',
          excess: false,
        })
        .expect(201)
    ).body;
    const request = { ...expense, planItemId: item.id, tier: 'want' };
    await owner
      .post(`/ledgers/${personal}/expenses`, { ...request, spentOn: '2027-01-01' })
      .expect(404);
    const added = await add(owner, personal, request);
    expect(added.tier).toBe('need');
    await owner.delete(`/ledgers/${personal}/plan-items/${item.id}`).expect(204);
    expect((await add(owner, personal, request)).id).toBe(added.id);
    await owner.post(`/ledgers/${personal}/expenses`, expense).expect(409);
    expect(await db.expense.findUnique({ where: { id: added.id } })).toMatchObject({
      planItemId: null,
    });
  });

  it('refuses a plan item from another ledger and hides the other ledger', async () => {
    const other = (await db.ledger.findUniqueOrThrow({ where: { ownerId: partner.id } })).id;
    const item = await db.planItem.create({
      data: {
        ledgerId: other,
        month: day('2026-12-01'),
        name: 'Rice',
        itemKey: 'rice',
        quantity: '1',
        unitPriceMinor: 10000,
        tier: 'NEED',
      },
    });
    await owner
      .post(`/ledgers/${personal}/expenses`, { ...expense, planItemId: item.id })
      .expect(404);
    await stranger.get(`/ledgers/${personal}/expenses?month=2026-12-01`).expect(404);
  });

  it('allows household partners to add and viewers only to read', async () => {
    const added = await add(partner, household);
    expect(
      (await viewer.get(`/ledgers/${household}/expenses?month=2026-12-01`).expect(200)).body,
    ).toEqual([added]);
    await viewer.post(`/ledgers/${household}/expenses`, expense).expect(403);
    await stranger.post(`/ledgers/${household}/expenses`, expense).expect(404);
  });

  it('validates amount, date, name, tier and payment method', async () => {
    for (const invalid of [
      { amountMinor: 0 },
      { amountMinor: 1.5 },
      { amountMinor: 1_000_000_000_000 },
      { spentOn: '2026-12-32' },
      { name: ' ' },
      { name: 'x'.repeat(61) },
      { tier: 'other' },
      { paymentMethod: 'cheque' },
    ])
      await owner.post(`/ledgers/${personal}/expenses`, { ...expense, ...invalid }).expect(400);
  });
});

describe('transfers', () => {
  it('shows one incoming household side and one outgoing personal side', async () => {
    const created = await owner
      .post('/transfers', {
        id: randomUUID(),
        fromLedgerId: personal,
        toLedgerId: household,
        amountMinor: 100000,
        transferredOn: '2026-12-22',
      })
      .expect(201);
    expect(created.body).toMatchObject({ amountMinor: 100000 });
    const incoming = TransferSideSchema.strict()
      .array()
      .parse(
        (await viewer.get(`/ledgers/${household}/transfers?month=2026-12-01`).expect(200)).body,
      );
    const outgoing = TransferSideSchema.strict()
      .array()
      .parse((await owner.get(`/ledgers/${personal}/transfers?month=2026-12-01`).expect(200)).body);
    expect(incoming).toMatchObject([
      { direction: 'in', amountMinor: 100000, counterpartName: 'Amina' },
    ]);
    expect(outgoing).toMatchObject([
      { direction: 'out', amountMinor: 100000, counterpartName: 'Home' },
    ]);
  });

  it('refuses same-ledger and personal-to-personal transfers', async () => {
    await owner
      .post('/transfers', {
        id: randomUUID(),
        fromLedgerId: personal,
        toLedgerId: personal,
        amountMinor: 1,
        transferredOn: '2026-12-22',
      })
      .expect(400);
    const other = (await db.ledger.findUniqueOrThrow({ where: { ownerId: partner.id } })).id;
    await owner
      .post('/transfers', {
        id: randomUUID(),
        fromLedgerId: personal,
        toLedgerId: other,
        amountMinor: 1,
        transferredOn: '2026-12-22',
      })
      .expect(404);
    expect(
      await db.transfer.findFirst({ where: { fromLedgerId: personal, toLedgerId: other } }),
    ).toBeNull();
  });

  it('requires write access to both ledgers and validates money and date', async () => {
    const viewerPersonal = (await db.ledger.findUniqueOrThrow({ where: { ownerId: viewer.id } }))
      .id;
    await viewer
      .post('/transfers', {
        id: randomUUID(),
        fromLedgerId: viewerPersonal,
        toLedgerId: household,
        amountMinor: 100,
        transferredOn: '2026-12-22',
      })
      .expect(403);
    await stranger
      .post('/transfers', {
        id: randomUUID(),
        fromLedgerId: personal,
        toLedgerId: household,
        amountMinor: 100,
        transferredOn: '2026-12-22',
      })
      .expect(404);
    for (const invalid of [
      { amountMinor: 0 },
      { amountMinor: 1.1 },
      { amountMinor: 1_000_000_000_000 },
      { transferredOn: '2026-13-01' },
    ]) {
      await owner
        .post('/transfers', {
          id: randomUUID(),
          fromLedgerId: personal,
          toLedgerId: household,
          amountMinor: 100,
          transferredOn: '2026-12-22',
          ...invalid,
        })
        .expect(400);
    }
  });

  it('retains an author name after they leave the household', async () => {
    await add(partner, household);
    const partnerPersonal = (await db.ledger.findUniqueOrThrow({ where: { ownerId: partner.id } }))
      .id;
    await partner
      .post('/transfers', {
        id: randomUUID(),
        fromLedgerId: partnerPersonal,
        toLedgerId: household,
        amountMinor: 100,
        transferredOn: '2026-12-22',
      })
      .expect(201);
    // A non-owner partner leaves and the owner can still resolve the historical author.
    await partner.post(`/households/${householdId}/leave`).expect(204);
    const names = (await owner.get(`/households/${householdId}/author-names`).expect(200)).body;
    expect(names).toContainEqual({ userId: partner.id, displayName: 'Karim', isMember: false });
    expect(await db.transfer.count({ where: { createdById: partner.id } })).toBe(1);

    await partner
      .post('/transfers', {
        id: randomUUID(),
        fromLedgerId: partnerPersonal,
        toLedgerId: household,
        amountMinor: 1,
        transferredOn: '2026-12-22',
      })
      .expect(404);
    const personalSides = TransferSideSchema.strict()
      .array()
      .parse(
        (await partner.get(`/ledgers/${partnerPersonal}/transfers?month=2026-12-01`).expect(200))
          .body,
      );
    expect(personalSides).toMatchObject([
      { direction: 'out', counterpartName: null, amountMinor: 100 },
    ]);
  });
});

describe('safe retries and accessible dates', () => {
  const move = () => ({
    id: randomUUID(),
    fromLedgerId: personal,
    toLedgerId: household,
    amountMinor: 500,
    transferredOn: expense.spentOn,
  });
  it('serializes expense retries and refuses a different entry or author', async () => {
    const [a, b] = await Promise.all([add(owner, household), add(owner, household)]);
    expect(a).toEqual(b);
    for (const [who, body] of [
      [partner, expense],
      [owner, { ...expense, name: 'Other' }],
    ] as const) {
      const res = await who.post(`/ledgers/${household}/expenses`, body).expect(409);
      expect(res.body.code).toBe('id_taken');
    }
  });
  it('returns one transfer on concurrent retries and rejects reuse', async () => {
    const body = move();
    const send = () => owner.post('/transfers', body).expect(201);
    const [a, b] = await Promise.all([send(), send()]);
    expect(a.body).toEqual(b.body);
    expect(
      (await owner.post('/transfers', { ...body, amountMinor: 1 }).expect(409)).body.code,
    ).toBe('id_taken');
    await partner.post('/transfers', body).expect(409);
    const other = await createHousehold(db, 'Other', [[stranger, 'PARTNER']]);
    await owner.post('/transfers', { ...move(), toLedgerId: other.ledgerId }).expect(404);
  });
  it('checks both date limits and rejects impossible days', async () => {
    for (const date of ['2026-11-30', '2027-02-01']) {
      const res = await owner
        .post(`/ledgers/${personal}/expenses`, { ...expense, spentOn: date })
        .expect(400);
      expect(res.body.code).toBe('date_out_of_range');
      expect(
        (await owner.post('/transfers', { ...move(), transferredOn: date }).expect(400)).body.code,
      ).toBe('date_out_of_range');
    }
    await owner.post('/transfers', { ...move(), transferredOn: '2026-02-31' }).expect(400);
    for (const date of ['2026-12-01', '2027-01-31']) {
      await add(owner, personal, { ...expense, id: randomUUID(), spentOn: date });
      await owner.post('/transfers', { ...move(), transferredOn: date }).expect(201);
    }
  });
  it('preserves the surviving ledger and cleans transfers with neither side', async () => {
    await owner.post('/transfers', move()).expect(201);
    const month = () => owner.get(`/ledgers/${personal}/months/2026-12-01`).expect(200);
    const before = (await month()).body.status;
    await viewer.post(`/households/${householdId}/leave`).expect(204);
    await partner.post(`/households/${householdId}/leave`).expect(204);
    const orphan = await db.transfer.create({
      data: {
        fromLedgerId: household,
        toLedgerId: null,
        amountMinor: 1n,
        transferredOn: day(expense.spentOn),
      },
    });
    await owner.post(`/households/${householdId}/leave`, { deleteIfLast: true }).expect(204);
    expect((await month()).body.status).toEqual(before);
    expect(
      (await owner.get(`/ledgers/${personal}/transfers?month=2026-12-01`).expect(200)).body,
    ).toMatchObject([{ counterpartName: null, amountMinor: 500 }]);
    expect(await db.transfer.findUnique({ where: { id: orphan.id } })).toBeNull();
  });
});
