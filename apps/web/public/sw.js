// The app's service worker: shows the daily reminder and opens the app when it is tapped.
// Ports dev-taki's public/sw-push.js.
self.addEventListener('push', (event) => {
  let data = {};
  try {
    data = event.data ? event.data.json() : {};
  } catch {
    data = {};
  }
  event.waitUntil(
    self.registration.showNotification(data.title || 'Barakah Budget', {
      body: data.body || '',
      data: { url: data.url || '/' },
    }),
  );
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const url = (event.notification.data && event.notification.data.url) || '/';
  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((windows) => {
      for (const w of windows) {
        if ('focus' in w) return w.focus();
      }
      return self.clients.openWindow(url);
    }),
  );
});

/* PWA_PRODUCTION_RUNTIME_BEGIN
const PAGE_CACHE_INVALIDATION_MARKER = '/__barakah_page_cache_invalidation_pending__';

self.addEventListener('install', (event) => {
  event.waitUntil(
    Promise.all([
      self.skipWaiting(),
      (async () => {
        const cache = await caches.open(STATIC_CACHE);
        await cache.addAll(PRECACHE_URLS);
      })(),
    ]),
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      const cacheNames = await caches.keys();
      const obsoleteCaches = cacheNames.filter(
        (name) =>
          (name.startsWith('barakah-static-') && name !== STATIC_CACHE) ||
          (name.startsWith('barakah-pages-') && name !== PAGES_CACHE),
      );
      await Promise.all(obsoleteCaches.map((name) => caches.delete(name)));
      await self.clients.claim();
    })(),
  );
});

async function readCache(cacheName, request) {
  try {
    return await (await caches.open(cacheName)).match(request);
  } catch {
    return undefined;
  }
}

async function cacheSuccessfulResponse(cacheName, request, response) {
  if (response.status !== 200 || response.redirected) return;
  try {
    await (await caches.open(cacheName)).put(request, response.clone());
  } catch {
    // A cache write failure must not replace a successful network response.
  }
}

self.addEventListener('fetch', (event) => {
  const request = event.request;
  const strategy = strategyFor(
    {
      url: request.url,
      method: request.method,
      mode: request.mode,
      destination: request.destination,
    },
    self.location.origin,
  );

  if (strategy === 'network-only') {
    if (isSignInNavigation(request)) {
      event.respondWith(
        (async () => {
          try {
            await clearPageCaches();
            return await fetchNetworkOnly(request);
          } catch {
            return Response.error();
          }
        })(),
      );
      return;
    }
    event.respondWith(fetchNetworkOnly(request));
    return;
  }

  if (strategy === 'network-first-page') {
    const initialEpoch = pageCacheEpoch;
    const canVerifySession = pageCacheClearsPending === 0 && !pageCacheInvalidationFailed;
    event.respondWith(
      (async () => {
        const verified =
          canVerifySession &&
          initialEpoch === pageCacheEpoch &&
          (await verifyPageSession());

        const requestEpoch = pageCacheEpoch;
        const canCacheForSession = verified && pageSessionVerified;

        let response;
        try {
          response = await fetch(request);
        } catch {
          if (!(await canUsePageCache(requestEpoch, canCacheForSession))) return readOfflineShell();
          const cached = await readCache(PAGES_CACHE, request);
          if (!(await canUsePageCache(requestEpoch, canCacheForSession))) return readOfflineShell();
          if (cached) {
            const marked = await markCachedPage(cached);
            if (!(await canUsePageCache(requestEpoch, canCacheForSession))) return readOfflineShell();
            const timestamp = marked.headers.get('X-Barakah-Cached-At');
            if (timestamp) {
              for (const clientId of [event.clientId, event.resultingClientId]) {
                if (clientId) offlinePageTimestamps.set(clientId, timestamp);
              }
            }
            return marked;
          }
          return readOfflineShell();
        }

        if (isSignInRedirect(response)) {
          try {
            await clearPageCaches();
            return response;
          } catch {
            return Response.error();
          }
        }

        try {
          await cachePageResponse(PAGES_CACHE, request, response, requestEpoch, canCacheForSession);
        } catch {
          // The network response remains usable when storage is unavailable.
        }
        for (const clientId of [event.clientId, event.resultingClientId]) {
          if (clientId) offlinePageTimestamps.delete(clientId);
        }
        return response;
      })(),
    );
    return;
  }

  if (strategy === 'cache-first-immutable') {
    event.respondWith(
      (async () => {
        const cached = await readCache(STATIC_CACHE, request);
        if (cached) return cached;
        try {
          const response = await fetch(request);
          await cacheSuccessfulResponse(STATIC_CACHE, request, response);
          return response;
        } catch {
          return Response.error();
        }
      })(),
    );
    return;
  }

  const refresh = (async () => {
    const response = await fetch(request);
    await cacheSuccessfulResponse(STATIC_CACHE, request, response);
    return response;
  })();
  event.waitUntil(refresh.then(() => undefined, () => undefined));
  event.respondWith(
    (async () => (await readCache(STATIC_CACHE, request)) ?? (await refresh))().catch(() =>
      Response.error(),
    ),
  );
});

let pageCacheEpoch = 0;
let pageCacheMutations = Promise.resolve();
let pageCacheClearsPending = 0;
let pageCacheInvalidationFailed = false;
let pageSessionVerified = false;
let pageSessionVerification = null;
const offlinePageTimestamps = new Map();

function serializePageCacheMutation(mutation) {
  const operation = pageCacheMutations.then(mutation, mutation);
  pageCacheMutations = operation.catch(() => undefined);
  return operation;
}

function clearPageCaches() {
  pageSessionVerified = false;
  offlinePageTimestamps.clear();
  pageCacheEpoch += 1;
  pageCacheClearsPending += 1;
  pageCacheInvalidationFailed = true;
  const deletion = serializePageCacheMutation(async () => {
    const cacheNames = await caches.keys();
    const pageCaches = cacheNames.filter((name) => name.startsWith('barakah-pages-'));
    let markerCache;
    let markerWritten = false;
    try {
      markerCache = await caches.open(STATIC_CACHE);
      await markerCache.put(PAGE_CACHE_INVALIDATION_MARKER, new Response('pending'));
      markerWritten = true;
    } catch {
      // If all page caches are removed, a persistent fence is no longer needed.
    }

    const deletions = await Promise.allSettled(pageCaches.map((name) => caches.delete(name)));
    const remainingPageCaches = (await caches.keys()).filter((name) =>
      name.startsWith('barakah-pages-'),
    );
    if (remainingPageCaches.length > 0 || deletions.some((result) => result.status === 'rejected')) {
      throw new Error('Page cache invalidation failed');
    }

    if (markerWritten) await markerCache.delete(PAGE_CACHE_INVALIDATION_MARKER);
  });
  return deletion.then(
    (result) => {
      pageCacheClearsPending -= 1;
      if (pageCacheClearsPending === 0) pageCacheInvalidationFailed = false;
      return result;
    },
    (error) => {
      pageCacheClearsPending -= 1;
      pageCacheInvalidationFailed = true;
      throw error;
    },
  );
}

async function verifyPageSession() {
  if (pageSessionVerified) return true;
  if (pageCacheClearsPending > 0 || pageCacheInvalidationFailed) return false;
  if (pageSessionVerification) return pageSessionVerification;

  const verificationEpoch = pageCacheEpoch;

  const operation = (async () => {
    try {
      const response = await fetch(
        new URL('/pwa/session', self.location.origin).href,
        {
          method: 'GET',
          credentials: 'same-origin',
          cache: 'no-store',
          redirect: 'error',
        },
      );

      if (
        response.status !== 204 ||
        response.redirected ||
        verificationEpoch !== pageCacheEpoch ||
        pageCacheClearsPending > 0
      ) {
        return false;
      }

      const clearing = clearPageCaches();
      const clearedEpoch = pageCacheEpoch;

      await clearing;

      if (
        clearedEpoch !== pageCacheEpoch ||
        pageCacheClearsPending > 0 ||
        pageCacheInvalidationFailed
      ) {
        return false;
      }

      pageSessionVerified = true;
      return true;
    } catch {
      return false;
    }
  })();

  pageSessionVerification = operation;

  try {
    return await operation;
  } finally {
    if (pageSessionVerification === operation) {
      pageSessionVerification = null;
    }
  }
}

async function cachePageResponse(cacheName, request, response, requestEpoch, canCacheForSession) {
  if (!(await canUsePageCache(requestEpoch, canCacheForSession))) return;
  if (response.status !== 200 || response.redirected) return;
  await serializePageCacheMutation(async () => {
    if (!(await canUsePageCache(requestEpoch, canCacheForSession))) return;
    const cache = await caches.open(cacheName);
    if (!(await canUsePageCache(requestEpoch, canCacheForSession))) return;
    const headers = new Headers(response.headers);
    headers.set('X-Barakah-Cached-At', new Date().toISOString());
    headers.delete('content-encoding');
    headers.delete('content-length');
    const cacheable = response.clone();
    await cache.put(request, new Response(cacheable.body, {
      status: response.status,
      statusText: response.statusText,
      headers,
    }));
  });
}

async function markCachedPage(response) {
  const timestamp = response.headers.get('X-Barakah-Cached-At') || new Date().toISOString();
  const body = await response.blob();
  const headers = new Headers(response.headers);
  headers.set('X-Barakah-Cached-At', timestamp);
  headers.delete('content-encoding');
  headers.delete('content-length');
  return new Response(body, { status: response.status, statusText: response.statusText, headers });
}

async function readOfflineShell() {
  return (await readCache(STATIC_CACHE, new URL('/offline', self.location.origin).href)) ?? Response.error();
}

async function canUsePageCache(requestEpoch, canCacheForSession) {
  const allowed =
    pageSessionVerified &&
    canCacheForSession &&
    requestEpoch === pageCacheEpoch &&
    pageCacheClearsPending === 0 &&
    !pageCacheInvalidationFailed;
  if (!allowed) return false;

  try {
    const marker = await (await caches.open(STATIC_CACHE)).match(
      PAGE_CACHE_INVALIDATION_MARKER,
    );
    if (marker) pageCacheInvalidationFailed = true;
    return (
      !marker &&
      pageSessionVerified &&
      canCacheForSession &&
      requestEpoch === pageCacheEpoch &&
      pageCacheClearsPending === 0 &&
      !pageCacheInvalidationFailed
    );
  } catch {
    pageCacheInvalidationFailed = true;
    return false;
  }
}

function isSignInNavigation(request) {
  if (request.method !== 'GET') return false;
  try {
    const url = new URL(request.url);
    return (
      url.origin === self.location.origin &&
      (request.mode === 'navigate' || url.searchParams.has('_rsc')) &&
      (isRoute(url.pathname, '/signin') || isRoute(url.pathname, '/login'))
    );
  } catch {
    return false;
  }
}

function isSignInRedirect(response) {
  if (response.type === 'opaqueredirect') return true;
  if (!response.redirected || !response.url) return false;
  try {
    const url = new URL(response.url);
    return (
      url.origin === self.location.origin &&
      (isRoute(url.pathname, '/signin') || isRoute(url.pathname, '/login'))
    );
  } catch {
    return false;
  }
}

async function fetchNetworkOnly(request) {
  const response = await fetch(request);
  if (isSignInRedirect(response)) {
    try {
      await clearPageCaches();
    } catch {
      return Response.error();
    }
  }
  return response;
}

self.addEventListener('message', (event) => {
  if (event.data?.type === 'offline-page-timestamp') {
    const port = event.ports?.[0];
    const clientId = event.source?.id;
    const timestamp = clientId ? offlinePageTimestamps.get(clientId) : undefined;
    const epoch = pageCacheEpoch;
    event.waitUntil(
      (async () => {
        const valid = timestamp && (await canUsePageCache(epoch, true));
        port?.postMessage({
          type: 'offline-page-timestamp-result',
          timestamp: valid && pageCacheEpoch === epoch ? timestamp : null,
        });
      })(),
    );
    return;
  }
  if (event.data?.type !== 'clear-caches') return;
  const port = event.ports?.[0];
  const acknowledgement = clearPageCaches().then(
    () => {
      try {
        port?.postMessage({ type: 'clear-caches-result', ok: true });
      } catch {
        // The caller's acknowledgement channel may have closed.
      }
    },
    () => {
      try {
        port?.postMessage({ type: 'clear-caches-result', ok: false });
      } catch {
        // The caller's acknowledgement channel may have closed.
      }
    },
  );
  event.waitUntil(acknowledgement);
});
PWA_PRODUCTION_RUNTIME_END */
