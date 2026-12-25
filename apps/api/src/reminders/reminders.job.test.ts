import { expect, test, vi } from 'vitest';
import { Clock } from '../common/clock.js';
import { loadApiEnv } from '../config/env.schema.js';
import type { Mailer } from '../mail/mailer.service.js';
import type { PrismaService } from '../prisma/prisma.service.js';
import type { PushSender } from './push-sender.js';
import { RemindersJob } from './reminders.job.js';

const base = {
  APP_ENV: 'staging',
  DATABASE_URL: 'postgresql://u:p@localhost:5432/db',
  APP_URL: 'http://localhost:3000',
  SMTP_URL: 'smtp://localhost:1025',
};

/** Whether the scheduled run looks for people to remind. */
async function looks(env: Record<string, string>): Promise<boolean> {
  const $queryRaw = vi.fn().mockResolvedValue([]);
  const job = new RemindersJob(
    { $queryRaw } as unknown as PrismaService,
    loadApiEnv({ ...base, ...env }),
    {} as Mailer,
    {} as PushSender,
    new Clock(),
  );
  await job.scheduled();
  return $queryRaw.mock.calls.length > 0;
}

test('reminds nobody unless REMINDERS_ENABLED=true', async () => {
  expect(await looks({})).toBe(false);
  expect(await looks({ REMINDERS_ENABLED: 'false' })).toBe(false);
  expect(await looks({ REMINDERS_ENABLED: 'true' })).toBe(true);
});

test('waits for the run before, however long it takes', async () => {
  let finish = (_: never[]) => {};
  const $queryRaw = vi
    .fn()
    .mockReturnValueOnce(new Promise((resolve) => (finish = resolve)))
    .mockResolvedValue([]);
  const job = new RemindersJob(
    { $queryRaw } as unknown as PrismaService,
    loadApiEnv({ ...base, REMINDERS_ENABLED: 'true' }),
    {} as Mailer,
    {} as PushSender,
    new Clock(),
  );
  const first = job.scheduled();
  await job.scheduled();
  expect($queryRaw).toHaveBeenCalledTimes(1);
  finish([]);
  await first;
  await job.scheduled();
  expect($queryRaw).toHaveBeenCalledTimes(2);
});

test('never runs by itself in the tests', async () => {
  expect(await looks({ REMINDERS_ENABLED: 'true', APP_ENV: 'test' })).toBe(false);
});
