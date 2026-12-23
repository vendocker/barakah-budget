'use client';

import { useLayoutEffect } from 'react';

/**
 * Sets window.__BARAKAH_CONFIG__. The script does it in a page from the server, before anything else
 * runs. When the server could not render a page, React renders all of it in the browser, where
 * scripts it adds never run: then the effect does it, and `text/plain` says it is no script.
 */
export function ConfigScript({ json }: { json: string }) {
  useLayoutEffect(() => {
    window.__BARAKAH_CONFIG__ ??= JSON.parse(json);
  }, [json]);
  return (
    <script
      type={typeof window === 'undefined' ? 'text/javascript' : 'text/plain'}
      suppressHydrationWarning
      dangerouslySetInnerHTML={{ __html: `window.__BARAKAH_CONFIG__=${json};` }}
    />
  );
}
