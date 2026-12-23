import { randomUUID } from 'node:crypto';
import { LedgerSummarySchema } from '@barakah/shared';
import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { PrismaClient } from '../src/generated/prisma/client.js';
import { createHousehold, registerNew, type TestUser, testDb } from './helpers.js';
import { createTestApp } from './setup-e2e.js';

let app: INestApplication;
let db: PrismaClient;
let owner: TestUser;
let partner: TestUser;
let viewer: TestUser;
let stranger: TestUser;
let home: { id: string; ledgerId: string };

const ledgersOf = async (user: TestUser) =>
  LedgerSummarySchema.strict()
    .array()
    .parse((await user.get('/ledgers').expect(200)).body);

beforeAll(async () => {
  app = await createTestApp();
  db = testDb();
  [owner, partner, viewer, stranger] = await Promise.all([
    registerNew(app),
    registerNew(app),
    registerNew(app),
    registerNew(app),
  ]);
  home = await createHousehold(db, 'Home', [
    [owner, 'PARTNER'],
    [partner, 'PARTNER'],
    [viewer, 'VIEWER'],
  ]);
});

afterAll(async () => {
  await app?.close();
  await db?.$disconnect();
});

describe('GET /ledgers', () => {
  it('gives new users a personal ledger they can write', async () => {
    expect(await ledgersOf(stranger)).toEqual([
      { id: expect.any(String), kind: 'personal', household: null, canWrite: true },
    ]);
  });

  it('lists personal then households', async () => {
    const ledgers = await ledgersOf(partner);
    expect(ledgers.map((l) => l.kind)).toEqual(['personal', 'household']);
    expect(ledgers[1]).toEqual({
      id: home.ledgerId,
      kind: 'household',
      household: { id: home.id, name: 'Home', ownerId: owner.id, role: 'partner' },
      canWrite: true,
    });
  });

  it('lists the household the user runs before the ones they only view, those by name', async () => {
    const mother = await registerNew(app);
    await createHousehold(db, 'B daughter', [
      [await registerNew(app), 'PARTNER'],
      [mother, 'VIEWER'],
    ]);
    await createHousehold(db, 'A sister', [
      [await registerNew(app), 'PARTNER'],
      [mother, 'VIEWER'],
    ]);
    await createHousehold(db, 'Own', [[mother, 'PARTNER']]);
    expect((await ledgersOf(mother)).map((l) => l.household?.name)).toEqual([
      undefined,
      'Own',
      'A sister',
      'B daughter',
    ]);
  });

  it('needs a session', async () => {
    await request(app.getHttpServer()).get('/api/ledgers').expect(401);
    await request(app.getHttpServer()).get(`/api/ledgers/${home.ledgerId}`).expect(401);
  });
});

describe('GET /ledgers/:ledgerId', () => {
  it('shows a partner the household', async () => {
    const res = await partner.get(`/ledgers/${home.ledgerId}`).expect(200);
    expect(res.body).toMatchObject({ canWrite: true, household: { role: 'partner' } });
  });

  it('shows a viewer the household read-only', async () => {
    const res = await viewer.get(`/ledgers/${home.ledgerId}`).expect(200);
    expect(res.body).toMatchObject({ canWrite: false, household: { role: 'viewer' } });
  });

  it('hides ledgers from strangers', async () => {
    await stranger.get(`/ledgers/${home.ledgerId}`).expect(404);
    const [personal] = await ledgersOf(owner);
    await partner.get(`/ledgers/${personal?.id}`).expect(404);
  });

  it('answers 404 for an unknown or malformed id', async () => {
    await owner.get(`/ledgers/${randomUUID()}`).expect(404);
    await owner.get('/ledgers/not-a-uuid').expect(404);
  });
});
