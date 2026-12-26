import { getI18n } from '@barakah/ui/i18n/server';
import type { ReactNode } from 'react';
import { OfflineIndicator } from '../pwa/offline-indicator';

/** The page around every new screen: one column up to 480px, centred on larger screens. */
export async function AppFrame({ children }: { children: ReactNode }) {
  const { t } = await getI18n();
  return (
    <>
      <a href="#main" className="skip-link">
        {t.common.skipToContent}
      </a>
      <div
        className="flex min-h-dvh flex-col bg-background font-sans text-foreground has-[.expenses-page]:h-dvh has-[.expenses-page]:overflow-hidden"
        data-slot="app"
      >
        <OfflineIndicator />
        <div className="mx-auto w-full max-w-[480px] has-[.expenses-page]:min-h-0 has-[.expenses-page]:flex-1 has-[.expenses-page]:flex has-[.expenses-page]:flex-col has-[.expenses-page]:overflow-hidden">
          {children}
        </div>
      </div>
    </>
  );
}
