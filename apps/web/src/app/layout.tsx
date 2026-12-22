import type { Metadata, Viewport } from 'next';
import type { ReactNode } from 'react';
import { LanguageModal } from '@barakah/ui/language-modal';
import { RuntimeConfigScript } from '../config/runtime-config-script';
import { I18nProvider } from '@barakah/ui/i18n/client';
import { getI18n, hasLocaleChoice } from '@barakah/ui/i18n/server';
import { banglaFont, displayFont, uiFont } from '@barakah/ui/fonts';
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
  const [{ locale }, chosen] = await Promise.all([getI18n(), hasLocaleChoice()]);
  return (
    <html
      lang={locale}
      className={`${displayFont.variable} ${uiFont.variable} ${banglaFont.variable}`}
    >
      <head>
        <RuntimeConfigScript />
      </head>
      <body>
        <I18nProvider locale={locale}>
          {children}
          <LanguageModal initialOpen={!chosen} />
        </I18nProvider>
      </body>
    </html>
  );
}
