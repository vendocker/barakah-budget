import { SESSION_COOKIE_NAME } from '@barakah/shared';
import type { Metadata, Viewport } from 'next';
import { cookies } from 'next/headers';
import type { ReactNode } from 'react';
import { LanguageModal } from '@barakah/ui/language-modal';
import { RuntimeConfigScript } from '../config/runtime-config-script';
import { parseTheme, THEME_COOKIE } from '../lib/theme';
import { I18nProvider } from '@barakah/ui/i18n/client';
import { loadWebEnv } from '../config/env';
import { getI18n, hasLocaleChoice } from '@barakah/ui/i18n/server';
import { banglaFont, displayFont, uiFont } from '@barakah/ui/fonts';
import { RegisterSw } from '../components/pwa/register-sw';
import { ReligiousContentProvider } from '../components/religious-content';
import '@barakah/ui/styles/tokens.css';
import '@barakah/ui/styles/base.css';
import './globals.css';
import './tailwind.css';

/** Public site origin, derived at request time from API_PUBLIC_URL (https://<domain>/api). */
function siteOrigin(): URL | undefined {
  try {
    return new URL(new URL(process.env.API_PUBLIC_URL ?? '').origin);
  } catch {
    return undefined;
  }
}

export async function generateMetadata(): Promise<Metadata> {
  const { t, locale } = await getI18n();
  return {
    metadataBase: siteOrigin(),
    title: { default: 'Barakah Budget', template: '%s · Barakah Budget' },
    description: t.meta.description,
    applicationName: 'Barakah Budget',
    appleWebApp: {
      capable: true,
      title: 'বারাকাহ বাজেট',
      statusBarStyle: 'default',
    },
    icons: { apple: '/icons/apple-touch-icon.png' },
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
  const env = loadWebEnv();
  const light = parseTheme(jar.get(THEME_COOKIE)?.value) === 'light';
  // Signed-in people have a language on their profile (see SavedLocale), so they are not asked.
  const askLanguage = !chosen && !jar.has(SESSION_COOKIE_NAME);
  return (
    <html
      lang={locale}
      className={`${displayFont.variable} ${uiFont.variable} ${banglaFont.variable}${light ? ' light' : ''}`}
    >
      <head>
        <RuntimeConfigScript />
      </head>
      <body>
        <RegisterSw />
        <I18nProvider locale={locale} cookieDomain={env.COOKIE_DOMAIN}>
          <ReligiousContentProvider enabled={env.RELIGIOUS_CONTENT_ENABLED}>
            {children}
          </ReligiousContentProvider>
          <LanguageModal initialOpen={askLanguage} />
        </I18nProvider>
      </body>
    </html>
  );
}
