import { AuthUserSchema } from '@barakah/shared';
import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { afterAll, beforeAll, expect, it } from 'vitest';
import { registerNew } from './helpers.js';
import { createTestApp } from './setup-e2e.js';

let app: INestApplication;

beforeAll(async () => {
  app = await createTestApp();
});

afterAll(async () => {
  await app?.close();
});

it('saves the language on the profile', async () => {
  const user = await registerNew(app, 'Nadia');
  const before = (await user.get('/auth/me').expect(200)).body;
  expect(before).toMatchObject({ displayName: 'Nadia', locale: 'bn', timezone: 'Asia/Dhaka' });

  const saved = await user.patch('/me', { locale: 'en' }).expect(200);
  expect(AuthUserSchema.strict().parse(saved.body)).toEqual({ ...before, locale: 'en' });
  expect((await user.get('/auth/me').expect(200)).body).toEqual(saved.body);
});

it('rejects a language the app does not have', async () => {
  const user = await registerNew(app);
  await user.patch('/me', { locale: 'fr' }).expect(400);
  expect((await user.get('/auth/me').expect(200)).body.locale).toBe('bn');
});

it('needs a session', async () => {
  await request(app.getHttpServer()).patch('/api/me').send({ locale: 'en' }).expect(401);
});
