import { randomUUID } from 'node:crypto';
import {
  AccountSchema,
  CategorySchema,
  LedgerSchema,
  TransactionPageSchema,
  TransactionSchema,
} from '@barakah/shared';
import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, test } from 'vitest';
import { BASE_CATEGORIES } from '../prisma/seed/data.js';
import { createTestApp } from './setup-e2e.js';

let app: INestApplication;
const http = () => request(app.getHttpServer());

interface Member {
  cookie: string;
  ledgerId: string;
  /** Request helpers scoped to this user's ledger. */
  get(path: string): request.Test;
  post(path: string, body: object): request.Test;
  patch(path: string, body: object): request.Test;
  del(path: string): request.Test;
}

async function signUp(): Promise<Member> {
  const res = await http()
    .post('/api/auth/register')
    .send({ email: `l-${randomUUID()}@example.com`, name: 'L', password: 'correct horse battery' })
    .expect(201);
  const cookie = ([] as string[])
    .concat(res.headers['set-cookie'] ?? [])
    .find((c) => c.startsWith('barakah_session='))
    ?.split(';')[0] as string;
  const ledgers = await http().get('/api/ledgers').set('Cookie', cookie).expect(200);
  const ledgerId = LedgerSchema.parse(ledgers.body[0]).id;
  const url = (p: string) => `/api/ledgers/${ledgerId}${p}`;
  return {
    cookie,
    ledgerId,
    get: (p) => http().get(url(p)).set('Cookie', cookie),
    post: (p, b) => http().post(url(p)).set('Cookie', cookie).send(b),
    patch: (p, b) => http().patch(url(p)).set('Cookie', cookie).send(b),
    del: (p) => http().delete(url(p)).set('Cookie', cookie),
  };
}

async function account(m: Member, body: object = {}) {
  const res = await m
    .post('/accounts', { name: `Acc ${randomUUID().slice(0, 8)}`, type: 'CASH', ...body })
    .expect(201);
  return AccountSchema.parse(res.body);
}

async function category(m: Member, kind: 'INCOME' | 'EXPENSE') {
  const res = await m.get('/categories').expect(200);
  return CategorySchema.array()
    .parse(res.body)
    .find((c) => c.kind === kind && !c.archived) as { id: string };
}

const tx = (accountId: string, over: object = {}) => ({
  accountId,
  kind: 'EXPENSE',
  amountMinor: 1000,
  occurredOn: '2026-12-01',
  ...over,
});

let alice: Member;
let bob: Member;

beforeAll(async () => {
  app = await createTestApp();
  [alice, bob] = [await signUp(), await signUp()];
});

afterAll(async () => {
  await app?.close();
});

describe('ledgers', () => {
  test('registering creates a personal BDT ledger the user owns', async () => {
    const res = await http().get('/api/ledgers').set('Cookie', alice.cookie).expect(200);
    expect(LedgerSchema.array().parse(res.body)).toEqual([
      { id: alice.ledgerId, name: 'Personal', currencyCode: 'BDT', role: 'OWNER' },
    ]);
  });

  test('the starter categories are copied into the new ledger', async () => {
    const res = await alice.get('/categories').expect(200);
    const names = CategorySchema.array()
      .parse(res.body)
      .map((c) => c.name);
    for (const c of BASE_CATEGORIES) expect(names).toContain(c.name);
  });

  test('signed-out requests are 401', async () => {
    await http().get('/api/ledgers').expect(401);
    await http().get(`/api/ledgers/${alice.ledgerId}/accounts`).expect(401);
  });
});

describe('isolation between ledgers', () => {
  test("another user's ledger is a 404 for every resource", async () => {
    for (const path of ['accounts', 'categories', 'transactions']) {
      await http()
        .get(`/api/ledgers/${alice.ledgerId}/${path}`)
        .set('Cookie', bob.cookie)
        .expect(404);
    }
    await http()
      .post(`/api/ledgers/${alice.ledgerId}/accounts`)
      .set('Cookie', bob.cookie)
      .send({ name: 'Sneaky', type: 'CASH' })
      .expect(404);
  });

  test('a malformed or unknown ledger id is a 404', async () => {
    await http().get('/api/ledgers/not-a-uuid/accounts').set('Cookie', alice.cookie).expect(404);
    await http()
      .get(`/api/ledgers/${randomUUID()}/accounts`)
      .set('Cookie', alice.cookie)
      .expect(404);
  });

  test("you can't book onto another ledger's account or category", async () => {
    const bobAccount = await account(bob);
    const bobCategory = await category(bob, 'EXPENSE');
    const mine = await account(alice);
    const r1 = await alice.post('/transactions', tx(bobAccount.id)).expect(400);
    expect(r1.body.errors.accountId).toEqual(['Unknown account']);
    const r2 = await alice
      .post('/transactions', tx(mine.id, { categoryId: bobCategory.id }))
      .expect(400);
    expect(r2.body.errors.categoryId).toEqual(['Unknown category']);
  });

  test("another ledger's transaction id is a 404 on get, update and delete", async () => {
    const a = await account(alice);
    const t = await alice.post('/transactions', tx(a.id)).expect(201);
    await bob.get(`/transactions/${t.body.id}`).expect(404);
    await bob.patch(`/transactions/${t.body.id}`, { note: 'x' }).expect(404);
    await bob.del(`/transactions/${t.body.id}`).expect(404);
    await alice.get(`/transactions/${t.body.id}`).expect(200);
  });
});

describe('accounts', () => {
  test('balance = opening + income - expenses', async () => {
    const a = await account(alice, { openingBalanceMinor: 50_000 });
    expect(a.balanceMinor).toBe(50_000);
    const income = await category(alice, 'INCOME');
    await alice
      .post(
        '/transactions',
        tx(a.id, { kind: 'INCOME', amountMinor: 120_000, categoryId: income.id }),
      )
      .expect(201);
    await alice.post('/transactions', tx(a.id, { amountMinor: 35_075 })).expect(201);
    const list = AccountSchema.array().parse((await alice.get('/accounts').expect(200)).body);
    expect(list.find((x) => x.id === a.id)?.balanceMinor).toBe(134_925);
  });

  test('names are unique per ledger (409) but may repeat across ledgers', async () => {
    await alice.post('/accounts', { name: 'Shared name', type: 'BANK' }).expect(201);
    await alice.post('/accounts', { name: 'Shared name', type: 'CASH' }).expect(409);
    await bob.post('/accounts', { name: 'Shared name', type: 'CASH' }).expect(201);
  });

  test('archived accounts keep their history but take no new transactions', async () => {
    const a = await account(alice);
    const t = await alice.post('/transactions', tx(a.id)).expect(201);
    const archived = await alice.patch(`/accounts/${a.id}`, { archived: true }).expect(200);
    expect(archived.body).toMatchObject({ archived: true, balanceMinor: -1000 });
    const r = await alice.post('/transactions', tx(a.id)).expect(400);
    expect(r.body.errors.accountId).toEqual(['Account is archived']);
    // Editing an existing transaction on it still works.
    await alice.patch(`/transactions/${t.body.id}`, { note: 'kept' }).expect(200);
  });

  test('rejects fractional money', async () => {
    await alice
      .post('/accounts', { name: 'Frac', type: 'CASH', openingBalanceMinor: 10.5 })
      .expect(400);
  });
});

describe('transactions', () => {
  test('create and read back exactly what was sent', async () => {
    const a = await account(alice);
    const food = await category(alice, 'EXPENSE');
    const body = tx(a.id, {
      categoryId: food.id,
      amountMinor: 12_550,
      occurredOn: '2028-02-29',
      note: '  Bazaar  ',
    });
    const created = TransactionSchema.parse(
      (await alice.post('/transactions', body).expect(201)).body,
    );
    expect(created).toMatchObject({
      accountId: a.id,
      categoryId: food.id,
      kind: 'EXPENSE',
      amountMinor: 12_550,
      occurredOn: '2028-02-29',
      note: 'Bazaar',
    });
    expect((await alice.get(`/transactions/${created.id}`).expect(200)).body).toEqual(created);
  });

  test('category kind must match the transaction kind, also after an update', async () => {
    const a = await account(alice);
    const income = await category(alice, 'INCOME');
    const r = await alice.post('/transactions', tx(a.id, { categoryId: income.id })).expect(400);
    expect(r.body.errors.categoryId[0]).toMatch(/income/);
    const ok = await alice
      .post('/transactions', tx(a.id, { kind: 'INCOME', categoryId: income.id }))
      .expect(201);
    await alice.patch(`/transactions/${ok.body.id}`, { kind: 'EXPENSE' }).expect(400);
    await alice
      .patch(`/transactions/${ok.body.id}`, { kind: 'EXPENSE', categoryId: null })
      .expect(200);
  });

  test.each([0, -5, 1.5])('amount %s is rejected', async (amountMinor) => {
    const a = await account(alice);
    await alice.post('/transactions', tx(a.id, { amountMinor })).expect(400);
  });

  test('update and delete', async () => {
    const a = await account(alice);
    const t = await alice.post('/transactions', tx(a.id)).expect(201);
    const u = await alice
      .patch(`/transactions/${t.body.id}`, { amountMinor: 2500, occurredOn: '2026-12-31' })
      .expect(200);
    expect(u.body).toMatchObject({ amountMinor: 2500, occurredOn: '2026-12-31' });
    await alice.patch(`/transactions/${t.body.id}`, {}).expect(400);
    await alice.del(`/transactions/${t.body.id}`).expect(204);
    await alice.get(`/transactions/${t.body.id}`).expect(404);
    await alice.del(`/transactions/${t.body.id}`).expect(404);
  });

  test('list: newest first, filtered by account and date, paginated by cursor', async () => {
    const m = await signUp();
    const a = await account(m);
    const other = await account(m);
    for (const d of ['2026-01-05', '2026-01-10', '2026-01-15', '2026-01-20', '2026-02-01']) {
      await m.post('/transactions', tx(a.id, { occurredOn: d })).expect(201);
    }
    await m.post('/transactions', tx(other.id, { occurredOn: '2026-01-12' })).expect(201);

    const q = `/transactions?accountId=${a.id}&from=2026-01-01&to=2026-01-31&limit=2`;
    const p1 = TransactionPageSchema.parse((await m.get(q).expect(200)).body);
    expect(p1.items.map((t) => t.occurredOn)).toEqual(['2026-01-20', '2026-01-15']);
    expect(p1.nextCursor).not.toBeNull();
    const p2 = TransactionPageSchema.parse(
      (await m.get(`${q}&cursor=${p1.nextCursor}`).expect(200)).body,
    );
    expect(p2.items.map((t) => t.occurredOn)).toEqual(['2026-01-10', '2026-01-05']);
    // The last page says so: no cursor, no extra empty page.
    expect(p2.nextCursor).toBeNull();
  });

  test('a cursor from another ledger is rejected', async () => {
    const a = await account(bob);
    const t = await bob.post('/transactions', tx(a.id)).expect(201);
    await alice.get(`/transactions?cursor=${t.body.id}`).expect(400);
  });

  test('bad query values are 400', async () => {
    await alice.get('/transactions?limit=500').expect(400);
    await alice.get('/transactions?from=2026-02-01&to=2026-01-01').expect(400);
  });
});

describe('categories', () => {
  test('add, rename, archive; archived ones cannot be chosen for new transactions', async () => {
    const c = await alice.post('/categories', { name: 'Zakat', kind: 'EXPENSE' }).expect(201);
    expect(c.body).toMatchObject({ name: 'Zakat', kind: 'EXPENSE', archived: false });
    await alice.post('/categories', { name: 'Zakat', kind: 'EXPENSE' }).expect(409);
    await alice.patch(`/categories/${c.body.id}`, { name: 'Zakat al-mal' }).expect(200);
    await alice.patch(`/categories/${c.body.id}`, { archived: true }).expect(200);
    const a = await account(alice);
    const r = await alice.post('/transactions', tx(a.id, { categoryId: c.body.id })).expect(400);
    expect(r.body.errors.categoryId).toEqual(['Category is archived']);
  });
});
