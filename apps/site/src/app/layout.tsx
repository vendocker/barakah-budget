import type { Metadata, Viewport } from 'next';
import { cookies } from 'next/headers';
import type { ReactNode } from 'react';
import { LanguageModal } from '@barakah/ui/language-modal';
import { I18nProvider } from '@barakah/ui/i18n/client';
import { getI18n, hasLocaleChoice } from '@barakah/ui/i18n/server';
import { Fraunces, Instrument_Sans, Noto_Sans_Bengali } from 'next/font/google';
import '@barakah/ui/styles/tokens.css';
import '@barakah/ui/styles/base.css';
import './landing.css';
import './tailwind.css';
import { loadSiteEnv } from '../config/env';

// Site headings use upright Fraunces. Keep the extra axes and italics out of the first load.
const displayFont = Fraunces({
  subsets: ['latin'],
  variable: '--font-display',
  display: 'swap',
  fallback: ['Iowan Old Style', 'Palatino Linotype', 'Georgia', 'serif'],
});

const uiFont = Instrument_Sans({
  subsets: ['latin'],
  variable: '--font-ui',
  display: 'swap',
});

// One variable weight range for the language dialog and Bengali landing page.
const banglaFont = Noto_Sans_Bengali({
  subsets: ['bengali'],
  weight: 'variable',
  variable: '--font-bn',
  display: 'swap',
  preload: false,
  fallback: ['Vrinda', 'Nirmala UI', 'sans-serif'],
});

export async function generateMetadata(): Promise<Metadata> {
  const { t, locale } = await getI18n();
  return {
    metadataBase: new URL(loadSiteEnv().SITE_URL),
    title: { default: 'Barakah Budget', template: '%s · Barakah Budget' },
    description: t.meta.description,
    applicationName: 'Barakah Budget',
    openGraph: {
      type: 'website',
      siteName: 'Barakah Budget',
      title: t.meta.homeTitle,
      description: t.meta.description,
      locale: locale === 'bn' ? 'bn_BD' : 'en_US',
      alternateLocale: locale === 'bn' ? 'en_US' : 'bn_BD',
    },
    twitter: {
      card: 'summary_large_image',
      title: t.meta.homeTitle,
      description: t.meta.description,
    },
  };
}

export const viewport: Viewport = { themeColor: '#090f0d', colorScheme: 'dark' };

export default async function RootLayout({ children }: { children: ReactNode }) {
  const [{ locale }, chosen, jar] = await Promise.all([getI18n(), hasLocaleChoice(), cookies()]);
  const light = jar.get('barakah_theme')?.value === 'light';
  const env = loadSiteEnv();
  return (
    <html
      lang={locale}
      className={`${displayFont.variable} ${uiFont.variable} ${banglaFont.variable}${light ? ' light' : ''}`}
    >
      <body>
        <I18nProvider locale={locale} cookieDomain={env.COOKIE_DOMAIN}>
          {children}
          <LanguageModal initialOpen={!chosen} unoptimizedLogo />
        </I18nProvider>
      </body>
    </html>
  );
}
