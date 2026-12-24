import { randomUUID } from 'node:crypto';
import type { INestApplication } from '@nestjs/common';
import { PrismaPg } from '@prisma/adapter-pg';
import request from 'supertest';
import { AuthService } from '../src/auth/auth.service.js';
import { SESSION_COOKIE } from '../src/auth/cookies.js';
import { UsersService } from '../src/auth/users.service.js';
import { type HouseholdRole, PrismaClient } from '../src/generated/prisma/client.js';
import type { Mail } from '../src/mail/mailer.service.js';
import { seedSectors } from '../src/savings/seed-sectors.js';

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
  put(path: string, body: object): request.Test;
  patch(path: string, body: object): request.Test;
  delete(path: string): request.Test;
}

/** The session cookie a response sets, as `name=value` for the next request. */
export function sessionCookie(res: request.Response): string {
  const cookie = ([] as string[])
    .concat(res.headers['set-cookie'] ?? [])
    .find((c) => c.startsWith('barakah_session='));
  if (!cookie) throw new Error('no session cookie set');
  return cookie.split(';')[0] as string;
}

/** The token in the link of a sign-in mail. */
export function tokenFrom(mail: Mail): string {
  const token = /\/auth\/callback\?token=([\w-]+)/.exec(mail.text)?.[1];
  if (!token) throw new Error('no sign-in link in the mail');
  return token;
}

/** A new signed-in user. The sign-in itself is tested in the auth specs. */
export async function registerNew(app: INestApplication, displayName = 'Test'): Promise<TestUser> {
  const http = () => request(app.getHttpServer());
  const user = await app
    .get(UsersService)
    .findOrCreateByEmail(`t-${randomUUID()}@example.com`, displayName);
  const { token } = await app.get(AuthService).startSession(user);
  const cookie = `${SESSION_COOKIE}=${token}`;
  return {
    id: user.id,
    get: (p) => http().get(`/api${p}`).set('Cookie', cookie),
    post: (p, b) => http().post(`/api${p}`).set('Cookie', cookie).send(b),
    put: (p, b) => http().put(`/api${p}`).set('Cookie', cookie).send(b),
    patch: (p, b) => http().patch(`/api${p}`).set('Cookie', cookie).send(b),
    delete: (p) => http().delete(`/api${p}`).set('Cookie', cookie),
  };
}

/** A household with its ledger and default sectors. The first member owns it. */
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
  const ledgerId = household.ledger?.id as string;
  await seedSectors(db, ledgerId);
  return { id: household.id, ledgerId };
}
