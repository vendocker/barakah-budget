import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import { beforeEach, describe, expect, it, vi } from 'vitest';

type Handler = (event: Record<string, unknown>) => void;
const handlers: Record<string, Handler> = {};
const showNotification = vi.fn();
const clients = { matchAll: vi.fn(), openWindow: vi.fn() };
runInNewContext(readFileSync('public/sw.js', 'utf8'), {
  self: {
    addEventListener: (type: string, handler: Handler) => (handlers[type] = handler),
    registration: { showNotification },
    clients,
  },
});

/** Runs a handler until everything it asked the browser to wait for is done. */
async function fire(type: string, event: Record<string, unknown>) {
  let done: unknown;
  handlers[type]?.({ ...event, waitUntil: (work: unknown) => (done = work) });
  await done;
}

beforeEach(() => {
  vi.resetAllMocks();
  clients.matchAll.mockResolvedValue([]);
});

it('keeps the development worker push-only', () => {
  expect(Object.keys(handlers).sort()).toEqual(['notificationclick', 'push']);
});

describe('push', () => {
  it('shows the reminder', async () => {
    const data = { title: 'বারাকাহ বাজেট', body: 'আজ', url: '/' };
    await fire('push', { data: { json: () => data } });
    expect(showNotification).toHaveBeenCalledWith('বারাকাহ বাজেট', {
      body: 'আজ',
      data: { url: '/' },
    });
  });

  // A push without a notification makes browsers show their own, or take the permission away.
  it('shows something whatever arrives', async () => {
    const broken = () => {
      throw new Error('not JSON');
    };
    for (const data of [null, { json: broken }]) await fire('push', { data });
    expect(showNotification).toHaveBeenCalledTimes(2);
    expect(showNotification).toHaveBeenLastCalledWith('Barakah Budget', {
      body: '',
      data: { url: '/' },
    });
  });
});

describe('a tap', () => {
  const notification = { close: vi.fn(), data: { url: '/' } };

  it('goes to the app when it is open', async () => {
    const focus = vi.fn();
    clients.matchAll.mockResolvedValue([{ focus }]);
    await fire('notificationclick', { notification });
    expect(notification.close).toHaveBeenCalled();
    expect(focus).toHaveBeenCalled();
    expect(clients.openWindow).not.toHaveBeenCalled();
  });

  it('opens it otherwise', async () => {
    await fire('notificationclick', { notification });
    expect(clients.openWindow).toHaveBeenCalledWith('/');
  });
});
