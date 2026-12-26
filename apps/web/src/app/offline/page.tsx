'use client';

import { Button } from '@barakah/ui/components/ui/button';
import { useI18n } from '@barakah/ui/i18n/client';

export default function OfflinePage() {
  const { t } = useI18n();

  return (
    <main
      id="main"
      className="flex min-h-dvh flex-col items-center justify-center gap-4 px-4 text-center"
    >
      <p role="alert" className="max-w-sm text-foreground">
        {t.ledger.loadFailed}
      </p>
      <Button onClick={() => window.location.reload()}>{t.common.retry}</Button>
    </main>
  );
}
