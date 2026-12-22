'use client';

import { ErrorPanel } from '../components/ui/error-panel';

export default function RootError({ error, retry }: { error: unknown; retry: () => void }) {
  return (
    <main id="main" className="container page center-page">
      <ErrorPanel error={error} retry={retry} homeHref="/" />
    </main>
  );
}
