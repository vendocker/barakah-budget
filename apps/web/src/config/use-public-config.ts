'use client';

import type { PublicConfig } from './public-config';

declare global {
  interface Window {
    __BARAKAH_CONFIG__?: PublicConfig;
  }
}

/** Browser-side access to the runtime public config injected by <RuntimeConfigScript/>. */
export function usePublicConfig(): PublicConfig {
  const config = typeof window === 'undefined' ? undefined : window.__BARAKAH_CONFIG__;
  if (!config) {
    throw new Error(
      'Public config is unavailable: call usePublicConfig only in the browser, or use getPublicConfig() on the server.',
    );
  }
  return config;
}
