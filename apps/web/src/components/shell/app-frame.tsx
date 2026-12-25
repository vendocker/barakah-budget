import { getI18n } from '@barakah/ui/i18n/server';
import type { ReactNode } from 'react';

/** The page around every new screen: one column up to 480px, centred on larger screens. */
export async function AppFrame({ children }: { children: ReactNode }) {
  const { t } = await getI18n();
  return (
    <>
      <a href="#main" className="skip-link">
        {t.common.skipToContent}
      </a>
      <div data-slot="app" className="min-h-dvh bg-background font-sans text-foreground">
        <div className="mx-auto w-full max-w-[480px] has-[.expenses-page]:flex has-[.expenses-page]:h-dvh has-[.expenses-page]:flex-col has-[.expenses-page]:overflow-hidden">
          {children}
        </div>
      </div>
    </>
  );
}
