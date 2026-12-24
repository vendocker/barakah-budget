import type { ReactNode } from 'react';
import { connection } from 'next/server';
import { DocsLayout } from 'fumadocs-ui/layouts/docs';
import { BrandLogo } from '@barakah/ui/brand';
import { displayFont, uiFont } from '@barakah/ui/fonts';
import { loadDocsEnv } from '@/config/env';
import { source } from '@/lib/source';
import { DocsProvider } from './providers';
import './global.css';

export const metadata = { title: 'Barakah Budget Docs', description: 'Guides and documentation.' };

export default async function RootLayout({ children }: { children: ReactNode }) {
  await connection();
  const env = loadDocsEnv();

  return (
    <html lang="en" suppressHydrationWarning>
      <body className={`${displayFont.variable} ${uiFont.variable} min-h-screen`}>
        <DocsProvider>
          <DocsLayout
            tree={source.getPageTree()}
            nav={{
              title: (
                <span className="flex items-center gap-2" aria-label="Barakah Budget home">
                  <BrandLogo size={32} decorative />
                  <span>Barakah Budget</span>
                </span>
              ),
              url: env.SITE_URL,
            }}
            links={[{ text: 'Open app', url: env.APP_URL }]}
          >
            {children}
          </DocsLayout>
        </DocsProvider>
      </body>
    </html>
  );
}
