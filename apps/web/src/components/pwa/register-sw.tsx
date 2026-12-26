'use client';

import { useEffect } from 'react';

type ServiceWorkerRegistrar = Pick<ServiceWorkerContainer, 'register'>;

export async function registerPwaWorker(
  environment: string,
  serviceWorker: ServiceWorkerRegistrar | undefined,
): Promise<void> {
  if (environment !== 'production' || !serviceWorker) return;

  try {
    await serviceWorker.register('/sw.js', { scope: '/' });
  } catch {
    // Registration is optional; the app remains usable without offline support.
  }
}

export function RegisterSw() {
  useEffect(() => {
    if (!('serviceWorker' in navigator)) return;
    void registerPwaWorker(process.env.NODE_ENV, navigator.serviceWorker);
  }, []);

  return null;
}
