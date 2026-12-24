'use client';

import type { ReactNode } from 'react';
import { RootProvider } from 'fumadocs-ui/provider/next';

export function DocsProvider({ children }: { children: ReactNode }) {
  return (
    <RootProvider
      theme={{
        defaultTheme: 'dark',
        enableSystem: false,
        scriptProps: typeof window === 'undefined' ? undefined : { type: 'application/json' },
      }}
    >
      {children}
    </RootProvider>
  );
}
