const ACKNOWLEDGEMENT_TIMEOUT_MS = 5_000;
const PAGE_CACHE_PREFIX = 'barakah-pages-';

async function clearStoredPageCaches(): Promise<boolean> {
  try {
    if (typeof caches === 'undefined') return true;

    const names = await caches.keys();
    const pageCaches = names.filter((name) => name.startsWith(PAGE_CACHE_PREFIX));

    await Promise.all(pageCaches.map((name) => caches.delete(name)));

    const remaining = await caches.keys();

    return !remaining.some((name) => name.startsWith(PAGE_CACHE_PREFIX));
  } catch {
    return false;
  }
}

function requestWorkerClear(worker: ServiceWorker): Promise<boolean> {
  if (typeof MessageChannel === 'undefined') {
    return Promise.resolve(false);
  }

  return new Promise((resolve) => {
    let settled = false;
    let timeout: ReturnType<typeof setTimeout> | undefined;
    let channel: MessageChannel | undefined;

    const finish = (success: boolean) => {
      if (settled) return;

      settled = true;

      if (timeout !== undefined) clearTimeout(timeout);

      channel?.port1.close();
      channel?.port2.close();

      resolve(success);
    };

    try {
      const messageChannel = new MessageChannel();
      channel = messageChannel;

      messageChannel.port1.onmessage = (event) => {
        finish(event.data?.type === 'clear-caches-result' && event.data.ok === true);
      };

      messageChannel.port1.onmessageerror = () => finish(false);

      timeout = setTimeout(() => finish(false), ACKNOWLEDGEMENT_TIMEOUT_MS);

      worker.postMessage({ type: 'clear-caches' }, [messageChannel.port2]);
    } catch {
      finish(false);
    }
  });
}

/** Invalidates private page caches before completing sign-out. */
export async function clearPageCaches(): Promise<boolean> {
  try {
    if (process.env.NODE_ENV === 'development') {
      return clearStoredPageCaches();
    }

    const serviceWorker = typeof navigator === 'undefined' ? undefined : navigator.serviceWorker;

    if (!serviceWorker) {
      return clearStoredPageCaches();
    }

    if (serviceWorker.controller) {
      return requestWorkerClear(serviceWorker.controller);
    }

    const registrations = await serviceWorker.getRegistrations();

    const registration = registrations.find(
      (entry) =>
        entry.active && (typeof location === 'undefined' || location.href.startsWith(entry.scope)),
    );

    if (registration?.active) {
      return requestWorkerClear(registration.active);
    }

    return clearStoredPageCaches();
  } catch {
    return false;
  }
}
