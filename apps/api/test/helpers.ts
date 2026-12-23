import { randomUUID } from 'node:crypto';
import type { INestApplication } from '@nestjs/common';
import { PrismaPg } from '@prisma/adapter-pg';
import request from 'supertest';
import { type HouseholdRole, PrismaClient } from '../src/generated/prisma/client.js';

/** A Prisma client on the e2e database, for arranging and checking rows. Disconnect it in afterAll. */
export function testDb(): PrismaClient {
  return new PrismaClient({
    adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL_TEST as string }),
  });
}

export interface TestUser {
  id: string;
  /** Requests to `/api/...` as this user. */
  get(path: string): request.Test;
  post(path: string, body?: object): request.Test;
  patch(path: string, body: object): request.Test;
}

/** Registers a new user through the API. */
export async function registerNew(app: INestApplication, displayName = 'Test'): Promise<TestUser> {
  const http = () => request(app.getHttpServer());
  const res = await http()
    .post('/api/auth/register')
    .send({
      email: `t-${randomUUID()}@example.com`,
      name: displayName,
      password: 'correct horse battery',
    })
    .expect(201);
  const cookie = ([] as string[])
    .concat(res.headers['set-cookie'] ?? [])
    .find((c) => c.startsWith('barakah_session='))
    ?.split(';')[0] as string;
  return {
    id: res.body.id as string,
    get: (p) => http().get(`/api${p}`).set('Cookie', cookie),
    post: (p, b) => http().post(`/api${p}`).set('Cookie', cookie).send(b),
    patch: (p, b) => http().patch(`/api${p}`).set('Cookie', cookie).send(b),
  };
}

/** A household with its ledger. The first member owns it. */
export async function createHousehold(
  db: PrismaClient,
  name: string,
  members: [TestUser, HouseholdRole][],
): Promise<{ id: string; ledgerId: string }> {
  const owner = members[0]?.[0] as TestUser;
  const household = await db.household.create({
    data: {
      name,
      ownerId: owner.id,
      ledger: { create: { kind: 'HOUSEHOLD' } },
      members: { create: members.map(([u, role]) => ({ userId: u.id, role })) },
    },
    include: { ledger: true },
  });
  return { id: household.id, ledgerId: household.ledger?.id as string };
}
