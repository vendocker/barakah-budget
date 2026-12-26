import { spawnSync } from 'node:child_process';
import { mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { runInNewContext } from 'node:vm';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';

type Handler = (event: Record<string, unknown>) => void;
type StoredCaches = Map<string, Map<string, Response>>;

const webRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const buildScript = path.join(webRoot, 'scripts/build-sw.mjs');
const workerSourcePath = path.join(webRoot, 'public/sw.js');
const strategySourcePath = path.join(
  path.dirname(fileURLToPath(import.meta.url)),
  'sw-strategy.ts',
);
const fixtureRoot = path.join(os.tmpdir(), `barakah-sw-runtime-${process.pid}`);
const buildId = 'runtime-test-build';
let generatedSource = '';

beforeAll(async () => {
  await mkdir(path.join(fixtureRoot, '.next'), { recursive: true });
  await mkdir(path.join(fixtureRoot, '.next/static'), { recursive: true });
  await mkdir(path.join(fixtureRoot, 'public'), { recursive: true });
  await mkdir(path.join(fixtureRoot, 'src/lib'), { recursive: true });
  await writeFile(path.join(fixtureRoot, '.next/BUILD_ID'), buildId);
  await writeFile(path.join(fixtureRoot, '.next/build-manifest.json'), '{}');
  await writeFile(path.join(fixtureRoot, '.next/app-build-manifest.json'), '{}');
  await writeFile(path.join(fixtureRoot, 'public/sw.js'), await readFile(workerSourcePath));
  await writeFile(
    path.join(fixtureRoot, 'src/lib/sw-strategy.ts'),
    await readFile(strategySourcePath),
  );
  const result = spawnSync(process.execPath, [buildScript, '--web-root', fixtureRoot], {
    encoding: 'utf8',
  });
  if (result.status !== 0) throw new Error(result.stderr || 'Service worker generation failed');
  generatedSource = await readFile(path.join(fixtureRoot, '.next/static/sw.js'), 'utf8');
});

afterAll(async () => rm(fixtureRoot, { recursive: true, force: true }));

function makeHarness(
  options: {
    fetch?: (request: RequestLike) => Promise<Response>;
    session?: () => Promise<Response>;
    failPut?: boolean;
    failDelete?: boolean;
    beforePut?: () => Promise<void>;
    beforeDelete?: () => Promise<void>;
    beforeMatch?: () => Promise<void>;
  } = {},
  stored: StoredCaches = new Map(),
) {
  const handlers: Record<string, Handler> = {};
  const requestKey = (request: RequestLike | string) =>
    typeof request === 'string' ? request : request.url;
  const cacheStorage = {
    keys: vi.fn(async () => [...stored.keys()]),
    open: vi.fn(async (name: string) => {
      let entries = stored.get(name);
      if (!entries) {
        entries = new Map();
        stored.set(name, entries);
      }
      const cache = entries;
      return {
        addAll: vi.fn(async () => undefined),
        match: vi.fn(async (request: RequestLike) => {
          const matched = cache.get(requestKey(request)) ?? null;
          if (name.startsWith('barakah-pages-')) await options.beforeMatch?.();
          return matched;
        }),
        put: vi.fn(async (request: RequestLike, response: Response) => {
          if (name.startsWith('barakah-pages-')) await options.beforePut?.();
          if (options.failPut) throw new Error('quota exceeded');
          cache.set(requestKey(request), response.clone());
        }),
        delete: vi.fn(async (request: RequestLike | string) => cache.delete(requestKey(request))),
      };
    }),
    delete: vi.fn(async (name: string) => {
      await options.beforeDelete?.();
      if (options.failDelete) throw new Error('storage unavailable');
      return stored.delete(name);
    }),
  };
  const skipWaiting = vi.fn(async () => undefined);
  const claim = vi.fn(async () => undefined);
  const fetch = vi.fn(options.fetch ?? (async () => new Response('network')));
  runInNewContext(generatedSource, {
    self: {
      addEventListener: (type: string, handler: Handler) => (handlers[type] = handler),
      location: { origin: 'https://barakah.example' },
      skipWaiting,
      clients: { claim, matchAll: vi.fn(async () => []), openWindow: vi.fn() },
      registration: { showNotification: vi.fn() },
    },
    caches: cacheStorage,
    fetch: (input: RequestLike | string, init?: RequestInit) => {
      if (typeof input === 'string') {
        expect(input).toBe('https://barakah.example/pwa/session');
        expect(init?.credentials).toBe('same-origin');
        expect(init?.cache).toBe('no-store');
        expect(init?.redirect).toBe('error');
        return options.session?.() ?? Promise.resolve(new Response(null, { status: 204 }));
      }
      return fetch(input);
    },
    URL,
    Response,
    Headers,
    Promise,
  });

  function dispatch(type: string, properties: Record<string, unknown> = {}) {
    const waits: Promise<unknown>[] = [];
    let response: Promise<Response> | undefined;
    const handler = handlers[type];
    if (!handler) throw new Error(`No ${type} handler was registered`);
    handler({
      ...properties,
      waitUntil: (work: Promise<unknown>) => waits.push(Promise.resolve(work)),
      respondWith: (work: Promise<Response> | Response) => (response = Promise.resolve(work)),
    });
    return {
      response: async () => {
        if (!response) throw new Error(`${type} did not call respondWith`);
        return response;
      },
      complete: async () => Promise.all(waits),
    };
  }

  return { handlers, stored, cacheStorage, skipWaiting, claim, fetch, dispatch };
}

type RequestLike = { url: string; method: string; mode: string; destination: string };

function request(path: string, options: Partial<RequestLike> = {}): RequestLike {
  return {
    url: new URL(path, 'https://barakah.example').href,
    method: options.method ?? 'GET',
    mode: options.mode ?? 'navigate',
    destination: options.destination ?? 'document',
  };
}

function response(body: string, status = 200, redirected = false): Response {
  const result = new Response(body, {
    status,
    headers: { 'content-type': 'text/html; charset=utf-8' },
  });
  if (redirected) {
    Object.defineProperties(result, {
      redirected: { value: true },
      url: { value: 'https://barakah.example/signin?next=%2Fledger%2Fpersonal%2Fplan' },
    });
  }
  return result;
}

function opaqueRedirectResponse(): Response {
  const result = new Response(null);
  Object.defineProperties(result, {
    type: { value: 'opaqueredirect' },
    status: { value: 0 },
    redirected: { value: false },
    url: { value: '' },
  });
  return result;
}

function seed(stored: StoredCaches, name: string, req: RequestLike, body: string) {
  const entries = stored.get(name) ?? new Map<string, Response>();
  entries.set(req.url, response(body));
  stored.set(name, entries);
}

async function textOf(responsePromise: Promise<Response>) {
  return (await responsePromise).text();
}

describe('generated production service worker', () => {
  it('clears every Barakah page cache on an explicit message and preserves other caches', async () => {
    const harness = makeHarness();
    for (const name of [
      'barakah-pages-old',
      `barakah-pages-${buildId}`,
      `barakah-static-${buildId}`,
      'other-app-pages',
    ]) {
      harness.stored.set(name, new Map());
    }
    const acknowledgements: unknown[] = [];

    await harness
      .dispatch('message', {
        data: { type: 'clear-caches' },
        ports: [{ postMessage: (message: unknown) => acknowledgements.push(message) }],
      })
      .complete();

    expect([...harness.stored.keys()].sort()).toEqual(
      [`barakah-static-${buildId}`, 'other-app-pages'].sort(),
    );
    expect(acknowledgements).toEqual([{ type: 'clear-caches-result', ok: true }]);
  });

  it.each(['/signin', '/login'])(
    'invalidates page caches before fetching the %s auth navigation',
    async (path) => {
      let privateCachePresentAtFetch = true;
      const harness = makeHarness({
        fetch: async () => {
          privateCachePresentAtFetch = harness.stored.has(`barakah-pages-${buildId}`);
          return response('sign in');
        },
      });
      seed(harness.stored, `barakah-pages-${buildId}`, request('/ledger/personal/plan'), 'private');

      await harness.dispatch('fetch', { request: request(path, { mode: 'navigate' }) }).response();

      expect(privateCachePresentAtFetch).toBe(false);
      expect([...harness.stored.keys()]).toEqual([`barakah-static-${buildId}`]);
      expect(harness.stored.get(`barakah-static-${buildId}`)?.size).toBe(0);
    },
  );

  it('fails closed when sign-in page cache deletion fails', async () => {
    const harness = makeHarness({ failDelete: true });
    seed(harness.stored, `barakah-pages-${buildId}`, request('/ledger/personal/plan'), 'private');

    const result = await harness
      .dispatch('fetch', { request: request('/signin', { mode: 'navigate' }) })
      .response();

    expect(result.type).toBe('error');
    expect(harness.fetch).not.toHaveBeenCalled();
    expect(harness.stored.has(`barakah-pages-${buildId}`)).toBe(true);
  });

  it('invalidates page caches when a navigation is redirected to sign-in', async () => {
    const harness = makeHarness({ fetch: async () => response('redirected', 200, true) });
    seed(harness.stored, `barakah-pages-${buildId}`, request('/ledger/personal/plan'), 'private');

    await harness
      .dispatch('fetch', {
        request: request('/ledger/personal/plan', { mode: 'navigate' }),
      })
      .response();

    expect([...harness.stored.keys()]).toEqual([`barakah-static-${buildId}`]);
    expect(harness.stored.get(`barakah-static-${buildId}`)?.size).toBe(0);
  });

  it('invalidates page caches when a network-only request is redirected to sign-in', async () => {
    const harness = makeHarness({ fetch: async () => response('redirected', 200, true) });
    seed(harness.stored, `barakah-pages-${buildId}`, request('/ledger/personal/plan'), 'private');

    await harness
      .dispatch('fetch', {
        request: request('/auth/refresh', { method: 'POST', mode: 'cors', destination: '' }),
      })
      .response();

    expect([...harness.stored.keys()]).toEqual([`barakah-static-${buildId}`]);
    expect(harness.stored.get(`barakah-static-${buildId}`)?.size).toBe(0);
  });

  it('invalidates page caches when navigation receives an opaque redirect', async () => {
    const harness = makeHarness({ fetch: async () => opaqueRedirectResponse() });
    seed(harness.stored, `barakah-pages-${buildId}`, request('/ledger/personal/plan'), 'private');

    await harness
      .dispatch('fetch', {
        request: request('/ledger/personal/plan', { mode: 'navigate' }),
      })
      .response();

    expect([...harness.stored.keys()]).toEqual([`barakah-static-${buildId}`]);
    expect(harness.stored.get(`barakah-static-${buildId}`)?.size).toBe(0);
  });

  it('persists failed invalidation across a service worker restart', async () => {
    const storage: StoredCaches = new Map();
    const firstWorker = makeHarness({ failDelete: true }, storage);
    const req = request('/ledger/personal/plan');
    seed(firstWorker.stored, `barakah-pages-${buildId}`, req, 'previous session');
    const acknowledgements: unknown[] = [];
    await firstWorker
      .dispatch('message', {
        data: { type: 'clear-caches' },
        ports: [{ postMessage: (message: unknown) => acknowledgements.push(message) }],
      })
      .complete();
    expect(acknowledgements).toEqual([{ type: 'clear-caches-result', ok: false }]);

    const restartedWorker = makeHarness(
      {
        session: async () => Promise.reject(new Error('offline')),
        fetch: async () => Promise.reject(new Error('offline')),
      },
      storage,
    );
    const result = await restartedWorker.dispatch('fetch', { request: req }).response();

    expect(result.type).toBe('error');
    expect(storage.has(`barakah-pages-${buildId}`)).toBe(true);
  });

  it('does not let a pending navigation response repopulate caches after invalidation', async () => {
    let resolveFetch!: (result: Response) => void;
    const harness = makeHarness({
      fetch: () => new Promise<Response>((resolve) => (resolveFetch = resolve)),
    });
    const navigation = harness.dispatch('fetch', {
      request: request('/ledger/personal/plan', { mode: 'navigate' }),
    });
    const acknowledgements: unknown[] = [];
    const clearing = harness.dispatch('message', {
      data: { type: 'clear-caches' },
      ports: [{ postMessage: (message: unknown) => acknowledgements.push(message) }],
    });
    await clearing.complete();

    resolveFetch(response('late private page'));
    await navigation.response();

    expect([...harness.stored.keys()]).toEqual([`barakah-static-${buildId}`]);
    expect(harness.stored.get(`barakah-static-${buildId}`)?.size).toBe(0);
    expect(acknowledgements).toEqual([{ type: 'clear-caches-result', ok: true }]);
  });

  it('serializes an in-flight page write before cache deletion', async () => {
    let markPutStarted!: () => void;
    let finishPut!: () => void;
    const putStarted = new Promise<void>((resolve) => (markPutStarted = resolve));
    const putGate = new Promise<void>((resolve) => (finishPut = resolve));
    const verifySession = vi.fn(async () => new Response(null, { status: 204 }));
    const harness = makeHarness({
      session: verifySession,
      fetch: async () => response('private page'),
      beforePut: async () => {
        markPutStarted();
        await putGate;
      },
    });
    const navigation = harness.dispatch('fetch', {
      request: request('/ledger/personal/plan', { mode: 'navigate' }),
    });
    await putStarted;
    const acknowledgements: unknown[] = [];
    const clearing = harness.dispatch('message', {
      data: { type: 'clear-caches' },
      ports: [{ postMessage: (message: unknown) => acknowledgements.push(message) }],
    });
    finishPut();
    await Promise.all([navigation.response(), clearing.complete()]);

    expect(verifySession).toHaveBeenCalledOnce();
    expect([...harness.stored.keys()]).toEqual([`barakah-static-${buildId}`]);
    expect(harness.stored.get(`barakah-static-${buildId}`)?.size).toBe(0);
    expect(acknowledgements).toEqual([{ type: 'clear-caches-result', ok: true }]);
  });

  it('does not cache navigation responses started while deletion is in progress', async () => {
    let markDeleteStarted!: () => void;
    let finishDelete!: () => void;
    const deleteStarted = new Promise<void>((resolve) => (markDeleteStarted = resolve));
    const deleteGate = new Promise<void>((resolve) => (finishDelete = resolve));
    const harness = makeHarness({
      beforeDelete: async () => {
        markDeleteStarted();
        await deleteGate;
      },
    });
    harness.stored.set(`barakah-pages-${buildId}`, new Map());
    const acknowledgements: unknown[] = [];
    const clearing = harness.dispatch('message', {
      data: { type: 'clear-caches' },
      ports: [{ postMessage: (message: unknown) => acknowledgements.push(message) }],
    });
    await deleteStarted;
    const navigation = harness.dispatch('fetch', {
      request: request('/ledger/personal/plan', { mode: 'navigate' }),
    });
    finishDelete();
    await Promise.all([navigation.response(), clearing.complete()]);

    expect([...harness.stored.keys()]).toEqual([`barakah-static-${buildId}`]);
    expect(harness.stored.get(`barakah-static-${buildId}`)?.size).toBe(0);
    expect(acknowledgements).toEqual([{ type: 'clear-caches-result', ok: true }]);
  });

  it('acknowledges a failed page cache deletion as failure', async () => {
    const harness = makeHarness({ failDelete: true });
    harness.stored.set(`barakah-pages-${buildId}`, new Map());
    const acknowledgements: unknown[] = [];

    await harness
      .dispatch('message', {
        data: { type: 'clear-caches' },
        ports: [{ postMessage: (message: unknown) => acknowledgements.push(message) }],
      })
      .complete();

    expect(acknowledgements).toEqual([{ type: 'clear-caches-result', ok: false }]);
    expect(harness.stored.has(`barakah-pages-${buildId}`)).toBe(true);

    await harness
      .dispatch('fetch', {
        request: request('/ledger/household/plan', { mode: 'navigate' }),
      })
      .response();
    expect(
      harness.cacheStorage.open.mock.calls.every(([name]) => name === `barakah-static-${buildId}`),
    ).toBe(true);
  });

  it('does not serve private page cache after invalidation has failed', async () => {
    const harness = makeHarness({
      failDelete: true,
      fetch: async () => Promise.reject(new Error('offline')),
    });
    const req = request('/ledger/personal/plan');
    seed(harness.stored, `barakah-pages-${buildId}`, req, 'previous session');
    await harness.dispatch('message', { data: { type: 'clear-caches' }, ports: [] }).complete();

    const result = await harness.dispatch('fetch', { request: req }).response();

    expect(result.type).toBe('error');
  });

  it('does not return a page-cache match that completes after invalidation begins', async () => {
    let markMatchStarted!: () => void;
    let finishMatch!: () => void;
    const matchStarted = new Promise<void>((resolve) => (markMatchStarted = resolve));
    const matchGate = new Promise<void>((resolve) => (finishMatch = resolve));
    let offline = false;
    let holdRead = false;
    const verifySession = vi.fn(async () => new Response(null, { status: 204 }));
    const harness = makeHarness({
      session: verifySession,
      fetch: async () => {
        if (offline) throw new Error('offline');
        return response('<html><body>verified private page</body></html>');
      },
      beforeMatch: async () => {
        if (!holdRead) return;
        markMatchStarted();
        await matchGate;
      },
    });
    const req = request('/ledger/personal/plan');
    await harness.dispatch('fetch', { request: req }).response();
    expect(await harness.stored.get(`barakah-pages-${buildId}`)?.get(req.url)?.text()).toContain(
      'verified private page',
    );
    offline = true;
    holdRead = true;
    const navigation = harness.dispatch('fetch', { request: req });
    await matchStarted;
    const clearing = harness.dispatch('message', { data: { type: 'clear-caches' }, ports: [] });
    await clearing.complete();
    finishMatch();

    const result = await navigation.response();

    expect(verifySession).toHaveBeenCalledOnce();
    expect(result.type).toBe('error');
  });

  it('returns only the public offline shell when session verification fails after a worker restart', async () => {
    const storage: StoredCaches = new Map();
    seed(
      storage,
      `barakah-static-${buildId}`,
      request('/offline', { mode: 'cors' }),
      'public offline shell',
    );
    seed(
      storage,
      `barakah-pages-${buildId}`,
      request('/ledger/personal/plan'),
      'private ledger data',
    );
    const harness = makeHarness(
      {
        session: async () => Promise.reject(new Error('offline')),
        fetch: async () => Promise.reject(new Error('offline')),
      },
      storage,
    );

    const result = await harness
      .dispatch('fetch', { request: request('/ledger/personal/plan') })
      .response();

    expect(await result.text()).toBe('public offline shell');
    expect(
      harness.cacheStorage.open.mock.calls.some(([name]) => name.startsWith('barakah-pages-')),
    ).toBe(false);
    expect(
      storage.get(`barakah-pages-${buildId}`)?.get(request('/ledger/personal/plan').url),
    ).toBeDefined();
  });

  it('rechecks session validity after reading a cached page body', async () => {
    let markReadStarted!: () => void;
    let finishRead!: () => void;
    const readStarted = new Promise<void>((resolve) => (markReadStarted = resolve));
    const readGate = new Promise<void>((resolve) => (finishRead = resolve));
    let offline = false;
    const storage: StoredCaches = new Map();
    const harness = makeHarness(
      {
        fetch: async () => {
          if (offline) throw new Error('offline');
          return response('<html><body>verified page</body></html>');
        },
      },
      storage,
    );
    const req = request('/ledger/personal/plan');
    await harness.dispatch('fetch', { request: req }).response();
    const delayedCachedResponse = new Response('<html><body>private cached page</body></html>', {
      status: 200,
      headers: { 'content-type': 'text/html', 'x-barakah-cached-at': '2026-12-26T00:00:00.000Z' },
    });
    Object.defineProperty(delayedCachedResponse, 'blob', {
      value: async () => {
        markReadStarted();
        await readGate;
        return new Blob(['<html><body>private cached page</body></html>'], { type: 'text/html' });
      },
    });
    harness.stored.get(`barakah-pages-${buildId}`)?.set(req.url, delayedCachedResponse);
    offline = true;
    seed(
      storage,
      `barakah-static-${buildId}`,
      request('/offline', { mode: 'cors' }),
      'safe offline fallback',
    );
    const navigation = harness.dispatch('fetch', {
      request: req,
      resultingClientId: 'offline-client',
    });
    await readStarted;
    const clearing = harness.dispatch('message', { data: { type: 'clear-caches' }, ports: [] });
    await clearing.complete();
    finishRead();

    const result = await navigation.response();
    expect(await result.text()).toBe('safe offline fallback');
  });

  it('does not rewrite cached HTML and serves its timestamp through the worker message channel', async () => {
    const req = request('/ledger/personal/plan');
    const html = '<html lang="en"><body><main>cached page</main></body></html>';
    const harness = makeHarness({
      fetch: async () => response(html),
    });
    await harness.dispatch('fetch', { request: req }).response();
    const stored = harness.stored.get(`barakah-pages-${buildId}`)?.get(req.url);
    expect(stored).toBeDefined();
    // The successful network response is replaced with a stable fixture for the cached read.
    harness.fetch.mockImplementation(async () => {
      throw new Error('offline');
    });
    const navigation = await harness
      .dispatch('fetch', {
        request: req,
        resultingClientId: 'cached-client',
      })
      .response();

    expect(await navigation.text()).toBe(html);
    const replies: unknown[] = [];
    await harness
      .dispatch('message', {
        data: { type: 'offline-page-timestamp' },
        source: { id: 'cached-client' },
        ports: [{ postMessage: (message: unknown) => replies.push(message), close: vi.fn() }],
      })
      .complete();
    expect(replies).toEqual([
      {
        type: 'offline-page-timestamp-result',
        timestamp: stored?.headers.get('X-Barakah-Cached-At'),
      },
    ]);
  });

  it('installs with skipWaiting and claims clients on activation', async () => {
    const harness = makeHarness();
    await harness.dispatch('install').complete();
    await harness.dispatch('activate').complete();

    expect(harness.skipWaiting).toHaveBeenCalledOnce();
    expect(harness.claim).toHaveBeenCalledOnce();
  });

  it('deletes only outdated Barakah static and page caches', async () => {
    const harness = makeHarness();
    for (const name of [
      'barakah-static-old',
      'barakah-pages-old',
      `barakah-static-${buildId}`,
      `barakah-pages-${buildId}`,
      'other-app-static',
    ]) {
      harness.stored.set(name, new Map());
    }

    await harness.dispatch('activate').complete();

    expect([...harness.stored.keys()].sort()).toEqual(
      [`barakah-static-${buildId}`, `barakah-pages-${buildId}`, 'other-app-static'].sort(),
    );
  });

  it('does not open private page caches for network-only requests', async () => {
    const harness = makeHarness();
    const external = { ...request('/api/ledgers'), url: 'https://api.example.com/ledgers' };
    const requests = [
      request('/api/ledgers'),
      request('/auth/callback'),
      request('/invite/secret'),
      request('/signin?next=/invite/secret'),
      request('/login?next=/invite/secret'),
      request('/ledger/personal/plan?_rsc=abc'),
      external,
      request('/ledger/personal/plan', { method: 'POST' }),
    ];

    for (const req of requests) {
      await textOf(harness.dispatch('fetch', { request: req }).response());
    }

    expect(harness.fetch).toHaveBeenCalledTimes(requests.length);
    expect(
      harness.cacheStorage.open.mock.calls.every(([name]) => name === `barakah-static-${buildId}`),
    ).toBe(true);
  });

  it('fetches eligible navigations first and caches successful non-redirected responses', async () => {
    const harness = makeHarness({ fetch: async () => response('fresh page') });
    const req = request('/ledger/personal/plan');

    expect(await textOf(harness.dispatch('fetch', { request: req }).response())).toBe('fresh page');
    expect(await harness.stored.get(`barakah-pages-${buildId}`)?.get(req.url)?.text()).toBe(
      'fresh page',
    );
  });

  it('uses a previously cached page when a navigation network request fails', async () => {
    const req = request('/ledger/personal/plan');
    let offline = false;

    const harness = makeHarness({
      fetch: async () => {
        if (offline) throw new Error('offline');
        return response('<html><body>cached page</body></html>');
      },
    });

    expect(await textOf(harness.dispatch('fetch', { request: req }).response())).toBe(
      '<html><body>cached page</body></html>',
    );

    expect(harness.stored.get(`barakah-pages-${buildId}`)?.has(req.url)).toBe(true);

    offline = true;

    const cached = await harness.dispatch('fetch', { request: req }).response();
    const cachedHtml = await cached.text();
    expect(cachedHtml).toContain('cached page');
    expect(cached.headers.get('x-barakah-cached-at')).toMatch(/^\d{4}-\d\d-\d\dT/);
    expect(cachedHtml).not.toContain('barakah-offline-indicator');
  });

  it.each([
    ['redirected', response('redirect', 200, true)],
    ['unsuccessful', response('not found', 404)],
  ])('does not cache %s navigation responses', async (_label, networkResponse) => {
    const harness = makeHarness({ fetch: async () => networkResponse });
    const req = request('/ledger/personal/plan');

    await harness.dispatch('fetch', { request: req }).response();

    expect(harness.stored.get(`barakah-pages-${buildId}`)?.has(req.url) ?? false).toBe(false);
  });

  it('returns the precached offline shell for an unvisited page when the network is unavailable', async () => {
    const harness = makeHarness({ fetch: async () => Promise.reject(new Error('offline')) });
    seed(
      harness.stored,
      `barakah-static-${buildId}`,
      request('/offline', { mode: 'cors' }),
      'offline shell',
    );
    const result = await harness.dispatch('fetch', { request: request('/unvisited') }).response();

    expect(await result.text()).toBe('offline shell');
  });

  it('uses cached immutable assets first and fetches missing assets from the network', async () => {
    const cachedReq = request('/_next/static/chunks/app.js', {
      mode: 'cors',
      destination: 'script',
    });
    const missingReq = request('/_next/static/chunks/missing.js', {
      mode: 'cors',
      destination: 'script',
    });
    const harness = makeHarness({ fetch: async () => response('network chunk') });
    seed(harness.stored, `barakah-static-${buildId}`, cachedReq, 'cached chunk');

    expect(await textOf(harness.dispatch('fetch', { request: cachedReq }).response())).toBe(
      'cached chunk',
    );
    expect(await textOf(harness.dispatch('fetch', { request: missingReq }).response())).toBe(
      'network chunk',
    );
    expect(harness.fetch).toHaveBeenCalledOnce();
    expect(await harness.stored.get(`barakah-static-${buildId}`)?.get(missingReq.url)?.text()).toBe(
      'network chunk',
    );
  });

  it('serves stale static resources and refreshes them within the event lifetime', async () => {
    const req = request('/icons/icon-192.png', { mode: 'cors', destination: 'image' });
    const harness = makeHarness({ fetch: async () => response('refreshed icon') });
    seed(harness.stored, `barakah-static-${buildId}`, req, 'cached icon');
    const event = harness.dispatch('fetch', { request: req });

    expect(await textOf(event.response())).toBe('cached icon');
    await event.complete();
    expect(await harness.stored.get(`barakah-static-${buildId}`)?.get(req.url)?.text()).toBe(
      'refreshed icon',
    );
  });

  it('does not cache failed stale-while-revalidate responses', async () => {
    const req = request('/assets/font.woff2', { mode: 'cors', destination: 'font' });
    const harness = makeHarness({ fetch: async () => response('not found', 404) });

    await harness.dispatch('fetch', { request: req }).response();

    expect(harness.stored.get(`barakah-static-${buildId}`)?.has(req.url)).toBe(false);
  });

  it('does not let a cache write failure break a successful network response', async () => {
    const harness = makeHarness({ fetch: async () => response('available'), failPut: true });
    const req = request('/ledger/personal/plan');

    expect(await textOf(harness.dispatch('fetch', { request: req }).response())).toBe('available');
  });

  it('registers production lifecycle and fetch handlers after generated constants are initialized', () => {
    const harness = makeHarness();

    expect(harness.handlers.install).toBeDefined();
    expect(harness.handlers.activate).toBeDefined();
    expect(harness.handlers.fetch).toBeDefined();
  });

  it('does not access Cache Storage for ordinary network-only requests', async () => {
    const harness = makeHarness();

    const requests = [
      request('/api/ledgers'),
      request('/auth/callback'),
      request('/invite/secret'),
      request('/ledger/personal/plan?_rsc=abc'),
      request('/ledger/personal/plan', { method: 'POST' }),
    ];

    for (const req of requests) {
      await harness.dispatch('fetch', { request: req }).response();
    }

    expect(harness.fetch).toHaveBeenCalledTimes(requests.length);
    expect(harness.cacheStorage.open).not.toHaveBeenCalled();
    expect(harness.cacheStorage.delete).not.toHaveBeenCalled();
    expect(harness.stored.size).toBe(0);
  });

  it('does not expose private pages after restart when marker writing and deletion both fail', async () => {
    const storage: StoredCaches = new Map();
    const firstWorker = makeHarness({ failPut: true, failDelete: true }, storage);

    const req = request('/ledger/personal/plan');

    seed(storage, `barakah-pages-${buildId}`, req, 'private');

    await firstWorker
      .dispatch('message', {
        data: { type: 'clear-caches' },
        ports: [],
      })
      .complete();

    const restartedWorker = makeHarness(
      {
        session: async () => Promise.reject(new Error('offline')),
        fetch: async () => Promise.reject(new Error('offline')),
      },
      storage,
    );

    const result = await restartedWorker.dispatch('fetch', { request: req }).response();

    expect(result.type).toBe('error');
  });

  it('blocks old private caches after an offline worker restart', async () => {
    const req = request('/ledger/personal/plan');
    const harness = makeHarness({
      fetch: async () => Promise.reject(new Error('offline')),
    });

    seed(harness.stored, `barakah-pages-${buildId}`, req, 'old private page');

    const result = await harness.dispatch('fetch', { request: req }).response();

    expect(result.type).toBe('error');
  });

  it('does not cache a successful page without verified authentication', async () => {
    const req = request('/ledger/personal/plan');
    const harness = makeHarness({
      session: async () => new Response(null, { status: 401 }),
      fetch: async () => response('network page'),
    });

    await harness.dispatch('fetch', { request: req }).response();

    expect(harness.stored.get(`barakah-pages-${buildId}`)?.has(req.url) ?? false).toBe(false);
  });

  it('clears previous private pages before enabling a verified session', async () => {
    const req = request('/ledger/personal/plan');
    const oldReq = request('/ledger/personal/expenses');

    const harness = makeHarness({
      session: async () => new Response(null, { status: 204 }),
      fetch: async () => response('fresh private page'),
    });

    seed(harness.stored, `barakah-pages-${buildId}`, oldReq, 'old session data');

    await harness.dispatch('fetch', { request: req }).response();

    expect(harness.stored.get(`barakah-pages-${buildId}`)?.has(oldReq.url) ?? false).toBe(false);
    expect(await harness.stored.get(`barakah-pages-${buildId}`)?.get(req.url)?.text()).toBe(
      'fresh private page',
    );
  });

  it('keeps private caching disabled if old caches cannot be deleted', async () => {
    const req = request('/ledger/personal/plan');

    const harness = makeHarness({
      failDelete: true,
      session: async () => new Response(null, { status: 204 }),
      fetch: async () => response('fresh network page'),
    });

    seed(harness.stored, `barakah-pages-${buildId}`, req, 'old private page');

    const result = await harness.dispatch('fetch', { request: req }).response();

    expect(await result.text()).toBe('fresh network page');
    expect(await harness.stored.get(`barakah-pages-${buildId}`)?.get(req.url)?.text()).toBe(
      'old private page',
    );
  });
});
