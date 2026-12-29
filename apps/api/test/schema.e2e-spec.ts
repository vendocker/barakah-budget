import { randomUUID } from 'node:crypto';
import { PrismaPg } from '@prisma/adapter-pg';
import { afterAll, expect, it } from 'vitest';
import { type Household, PrismaClient, type User } from '../src/generated/prisma/client.js';

const prisma = new PrismaClient({
  adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL_TEST as string }),
});

afterAll(async () => {
  await prisma.$disconnect();
});

const makeUser = (): Promise<User> =>
  prisma.user.create({
    data: { email: `s-${randomUUID()}@example.com`, displayName: 'S' },
  });

const makeHousehold = (owner: User): Promise<Household> =>
  prisma.household.create({ data: { name: 'H', ownerId: owner.id } });

it('allows one partner household per user', async () => {
  const u = await makeUser();
  const [h1, h2] = [await makeHousehold(u), await makeHousehold(await makeUser())];
  await prisma.householdMember.create({
    data: { householdId: h1.id, userId: u.id, role: 'PARTNER' },
  });
  await expect(
    prisma.householdMember.create({ data: { householdId: h2.id, userId: u.id, role: 'PARTNER' } }),
  ).rejects.toMatchObject({ code: 'P2002' });
  await expect(
    prisma.householdMember.create({ data: { householdId: h2.id, userId: u.id, role: 'VIEWER' } }),
  ).resolves.toBeTruthy();
});

it('rejects a ledger that is both personal and household', async () => {
  const u = await makeUser();
  const h = await makeHousehold(u);
  await expect(
    prisma.$executeRaw`insert into ledger (id, kind, household_id, owner_id) values (gen_random_uuid(), 'PERSONAL', ${h.id}::uuid, ${u.id}::uuid)`,
  ).rejects.toThrow(/ledger_kind_matches_owner/);
});

it('rejects a locale other than bn or en', async () => {
  const u = await makeUser();
  expect(u).toMatchObject({ locale: 'bn', timezone: 'Asia/Dhaka' });
  await expect(prisma.user.update({ where: { id: u.id }, data: { locale: 'fr' } })).rejects.toThrow(
    /user_locale_check/,
  );
});

it('keeps no password column', async () => {
  const columns = await prisma.$queryRaw<{ column_name: string }[]>`
    select column_name from information_schema.columns
    where table_schema = 'public' and table_name = 'user'`;
  const names = columns.map((c) => c.column_name);
  expect(names).toContain('email');
  expect(names.filter((name) => /password/i.test(name))).toEqual([]);
});
