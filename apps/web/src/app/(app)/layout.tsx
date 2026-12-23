import type { Viewport } from 'next';
import { cookies } from 'next/headers';
import type { ReactNode } from 'react';
import { getI18n } from '@barakah/ui/i18n/server';
import { parseTheme, THEME_COOKIE } from '../../lib/theme';

export async function generateViewport(): Promise<Viewport> {
  return parseTheme((await cookies()).get(THEME_COOKIE)?.value) === 'light'
    ? { themeColor: '#f6f1e6', colorScheme: 'light' }
    : { themeColor: '#090f0d', colorScheme: 'dark' };
}

/** The signed-in screens: one column up to 480px, centred on larger screens. */
export default async function AppLayout({ children }: { children: ReactNode }) {
  const { t } = await getI18n();
  return (
    <>
      <a href="#main" className="skip-link">
        {t.common.skipToContent}
      </a>
      <div data-slot="app" className="min-h-dvh bg-background font-sans text-foreground">
        <div className="mx-auto w-full max-w-[480px]">{children}</div>
      </div>
    </>
  );
}
