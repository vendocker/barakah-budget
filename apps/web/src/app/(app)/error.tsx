'use client';

import { Button } from '@barakah/ui/components/ui/button';
import { useI18n } from '@barakah/ui/i18n/client';

export default function AppError({ retry }: { error: unknown; retry: () => void }) {
  const { t } = useI18n();
  return (
    <main id="main" className="flex min-h-dvh flex-col justify-center gap-4 px-4">
      <p role="alert">{t.ledger.loadFailed}</p>
      <Button onClick={() => retry()}>{t.common.retry}</Button>
    </main>
  );
}
