import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { runInNewContext } from 'node:vm';
import { expect, it, vi } from 'vitest';

const rollbackWorker = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  '../../../../docs/runbooks/pwa-worker-rollback.js',
);

it('rollback worker clears only Barakah caches and keeps push without a fetch handler', async () => {
  const source = await readFile(rollbackWorker, 'utf8');
  const handlers = new Map<string, (event: Record<string, unknown>) => void>();
  const cacheNames = ['barakah-static-build-1', 'barakah-pages-build-1', 'other-app-cache'];
  const deleted: string[] = [];
  const showNotification = vi.fn();
  const claim = vi.fn();
  const skipWaiting = vi.fn();
  const clients = {
    claim,
    matchAll: vi.fn(async (): Promise<Array<{ focus: () => void }>> => []),
    openWindow: vi.fn(),
  };

  runInNewContext(source, {
    self: {
      addEventListener: (name: string, handler: (event: Record<string, unknown>) => void) =>
        handlers.set(name, handler),
      skipWaiting,
      clients,
      registration: { showNotification },
    },
    caches: {
      keys: async () => cacheNames,
      delete: async (name: string) => {
        deleted.push(name);
        return true;
      },
    },
    Promise,
  });

  const waits: Promise<unknown>[] = [];
  handlers.get('install')?.({ waitUntil: (promise: Promise<unknown>) => waits.push(promise) });
  await Promise.all(waits);
  waits.length = 0;
  handlers.get('activate')?.({ waitUntil: (promise: Promise<unknown>) => waits.push(promise) });
  await Promise.all(waits);

  expect([...handlers.keys()].sort()).toEqual(['activate', 'install', 'notificationclick', 'push']);
  expect(deleted.sort()).toEqual(['barakah-pages-build-1', 'barakah-static-build-1']);
  expect(skipWaiting).toHaveBeenCalledOnce();
  expect(claim).toHaveBeenCalledOnce();
  expect(source).not.toMatch(/addEventListener\(['"]fetch/);
  expect(source).not.toContain('unregister(');

  const pushWaits: Promise<unknown>[] = [];
  handlers.get('push')?.({
    data: {
      json: () => ({
        title: 'Reminder',
        body: 'Review your spending',
        url: '/ledger/personal/plan',
      }),
    },
    waitUntil: (promise: Promise<unknown>) => pushWaits.push(promise),
  });
  await Promise.all(pushWaits);
  expect(showNotification).toHaveBeenCalledWith('Reminder', {
    body: 'Review your spending',
    data: { url: '/ledger/personal/plan' },
  });

  const close = vi.fn();
  const focus = vi.fn();
  clients.matchAll.mockResolvedValue([{ focus }]);
  const clickWaits: Promise<unknown>[] = [];
  handlers.get('notificationclick')?.({
    notification: { close, data: { url: '/ledger/personal/plan' } },
    waitUntil: (promise: Promise<unknown>) => clickWaits.push(promise),
  });
  await Promise.all(clickWaits);
  expect(close).toHaveBeenCalledOnce();
  expect(focus).toHaveBeenCalledOnce();
  expect(clients.openWindow).not.toHaveBeenCalled();
});
