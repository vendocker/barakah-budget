import { HealthResponseSchema } from '@barakah/shared';
import { describe, expect, test, vi } from 'vitest';
import { loadApiEnv } from '../config/env.schema.js';
import { HealthController } from './health.controller.js';

const env = loadApiEnv({
  APP_ENV: 'staging',
  APP_VERSION: 'v1.2.3',
  DATABASE_URL: 'postgresql://u:p@localhost:5432/db',
  APP_URL: 'https://b.example',
  SMTP_URL: 'smtp://mail.example',
});

describe('HealthController', () => {
  test('reports db up with 200', async () => {
    const res = { status: vi.fn() };
    const c = new HealthController({ isUp: async () => true } as never, env);
    const body = await c.check(res as never);
    expect(HealthResponseSchema.parse(body)).toEqual({
      status: 'ok',
      version: 'v1.2.3',
      env: 'staging',
      db: 'up',
    });
    expect(res.status).not.toHaveBeenCalled();
  });

  test('reports db down with 503', async () => {
    const res = { status: vi.fn() };
    const c = new HealthController({ isUp: async () => false } as never, env);
    const body = await c.check(res as never);
    expect(body.db).toBe('down');
    expect(res.status).toHaveBeenCalledWith(503);
  });
});
