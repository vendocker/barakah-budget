import { afterEach, describe, expect, it, vi } from 'vitest';
import { clearPageCaches } from './clear-page-caches';

class FakePort {
  onmessage: ((event: { data: unknown }) => void) | null = null;
  onmessageerror: (() => void) | null = null;
  peer?: FakePort;

  postMessage(data: unknown) {
    this.peer?.onmessage?.({ data });
  }

  close() {}
}

class FakeMessageChannel {
  port1 = new FakePort();
  port2 = new FakePort();

  constructor() {
    this.port1.peer = this.port2;
    this.port2.peer = this.port1;
  }
}

function cacheStorage(initial: string[] = [], deleteFails = false) {
  const names = new Set(initial);
  return {
    names,
    keys: vi.fn(async () => [...names]),
    delete: vi.fn(async (name: string) => {
      if (deleteFails) throw new Error('storage unavailable');
      return names.delete(name);
    }),
  };
}

function workerEnvironment(
  postMessage: (message: unknown, transfer: FakePort[]) => void = (_message, transfer) => {
    transfer[0]?.postMessage({ type: 'clear-caches-result', ok: true });
  },
  options: { controller?: { postMessage: typeof postMessage } | null; active?: boolean } = {},
) {
  const controller =
    options.controller === undefined ? { postMessage: vi.fn(postMessage) } : options.controller;
  const active = options.active === false ? undefined : { postMessage: vi.fn(postMessage) };
  const container = {
    controller,
    getRegistrations: vi.fn(async () => (active ? [{ active }] : [])),
  };
  vi.stubGlobal('navigator', { serviceWorker: container });
  vi.stubGlobal('MessageChannel', FakeMessageChannel);
  return { controller, active, container };
}

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

describe('clearPageCaches', () => {
  it('waits for a positive acknowledgement from the controlling worker', async () => {
    const environment = workerEnvironment();
    vi.stubGlobal('caches', cacheStorage());

    await expect(clearPageCaches()).resolves.toBe(true);
    expect(environment.controller?.postMessage).toHaveBeenCalledWith(
      { type: 'clear-caches' },
      expect.any(Array),
    );
  });

  it('clears page caches directly in development without waiting on the push-only worker', async () => {
    vi.stubEnv('NODE_ENV', 'development');
    const environment = workerEnvironment(() => undefined);
    const storage = cacheStorage(['barakah-pages-build-a', 'barakah-static-build-a']);
    vi.stubGlobal('caches', storage);

    await expect(clearPageCaches()).resolves.toBe(true);

    expect(storage.names).toEqual(new Set(['barakah-static-build-a']));
    expect(environment.controller?.postMessage).not.toHaveBeenCalled();
    expect(environment.container.getRegistrations).not.toHaveBeenCalled();
  });

  it('allows logout when service worker support is absent and no page cache exists', async () => {
    vi.stubGlobal('navigator', {});
    vi.stubGlobal('caches', cacheStorage());

    await expect(clearPageCaches()).resolves.toBe(true);
  });

  it('deletes existing page caches when service worker support is absent', async () => {
    vi.stubGlobal('navigator', {});
    const storage = cacheStorage(['barakah-pages-old', 'barakah-static-current', 'other-cache']);
    vi.stubGlobal('caches', storage);

    await expect(clearPageCaches()).resolves.toBe(true);

    expect(storage.names).toEqual(new Set(['barakah-static-current', 'other-cache']));
  });

  it('allows logout with no controller when there are no page caches or active workers', async () => {
    const environment = workerEnvironment(() => undefined, { controller: null, active: false });
    vi.stubGlobal('caches', cacheStorage());

    await expect(clearPageCaches()).resolves.toBe(true);

    expect(environment.container.getRegistrations).toHaveBeenCalledOnce();
  });

  it('deletes existing page caches directly when no controller or active worker exists', async () => {
    workerEnvironment(() => undefined, { controller: null, active: false });
    const storage = cacheStorage(['barakah-pages-old', 'barakah-pages-current']);
    vi.stubGlobal('caches', storage);

    await expect(clearPageCaches()).resolves.toBe(true);

    expect(storage.names.size).toBe(0);
  });

  it('uses an active registration when no worker controls the page', async () => {
    const environment = workerEnvironment(
      (_message, transfer) => {
        transfer[0]?.postMessage({ type: 'clear-caches-result', ok: true });
      },
      { controller: null },
    );
    vi.stubGlobal('caches', cacheStorage(['barakah-pages-old']));

    await expect(clearPageCaches()).resolves.toBe(true);

    expect(environment.active?.postMessage).toHaveBeenCalledOnce();
  });

  it('does not report success when direct cache deletion fails', async () => {
    vi.stubGlobal('navigator', {});
    vi.stubGlobal('caches', cacheStorage(['barakah-pages-old'], true));

    await expect(clearPageCaches()).resolves.toBe(false);
  });

  it('returns false when there is no MessageChannel for an active production worker', async () => {
    workerEnvironment(() => undefined);
    vi.stubGlobal('caches', cacheStorage());
    vi.stubGlobal('MessageChannel', undefined);

    await expect(clearPageCaches()).resolves.toBe(false);
  });

  it('returns false when the worker rejects the clear request', async () => {
    workerEnvironment((_message, transfer) => {
      transfer[0]?.postMessage({ type: 'clear-caches-result', ok: false });
    });
    vi.stubGlobal('caches', cacheStorage());

    await expect(clearPageCaches()).resolves.toBe(false);
  });

  it('returns false when posting the message throws', async () => {
    workerEnvironment(() => {
      throw new Error('worker unavailable');
    });
    vi.stubGlobal('caches', cacheStorage());

    await expect(clearPageCaches()).resolves.toBe(false);
  });

  it('returns false when the acknowledgement channel reports an error', async () => {
    workerEnvironment((_message, transfer) => transfer[0]?.peer?.onmessageerror?.());
    vi.stubGlobal('caches', cacheStorage());

    await expect(clearPageCaches()).resolves.toBe(false);
  });

  it('returns false when the worker does not acknowledge before the timeout', async () => {
    vi.useFakeTimers();
    workerEnvironment(() => undefined);
    vi.stubGlobal('caches', cacheStorage());
    const result = clearPageCaches();

    await vi.advanceTimersByTimeAsync(5_000);

    await expect(result).resolves.toBe(false);
  });
});
