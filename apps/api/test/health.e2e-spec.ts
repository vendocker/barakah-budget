import { HealthResponseSchema } from '@barakah/shared';
import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { afterAll, beforeAll, expect, test } from 'vitest';
import { createTestApp } from './setup-e2e.js';

let app: INestApplication;

beforeAll(async () => {
  app = await createTestApp();
});

afterAll(async () => {
  await app?.close();
});

test('GET /api/health reports ok with database up', async () => {
  const res = await request(app.getHttpServer()).get('/api/health').expect(200);
  const body = HealthResponseSchema.parse(res.body);
  expect(body.db).toBe('up');
  expect(body.env).toBe('test');
});
