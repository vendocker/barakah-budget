import { I18nProvider } from '@barakah/ui/i18n/client';
import { dictionaries } from '@barakah/ui/i18n/dictionaries';
import { renderToStaticMarkup } from 'react-dom/server';
import { expect, it, vi } from 'vitest';
import HomePage from './page';

vi.mock('next/server', () => ({ connection: async () => undefined }));
vi.mock('next/navigation', () => ({ useRouter: () => ({ refresh: vi.fn() }) }));
vi.mock('@barakah/ui/i18n/server', () => ({ getI18n: async () => ({ t: dictionaries.en }) }));
vi.mock('../lib/health', () => ({ fetchHealth: async () => null }));
vi.mock('../config/env', () => ({
  loadSiteEnv: () => ({ APP_ENV: 'test', APP_URL: 'https://app.example.com' }),
}));

it('links only to pages the app has: signing in also creates the account', async () => {
  const html = renderToStaticMarkup(<I18nProvider locale="en">{await HomePage()}</I18nProvider>);
  const paths = [...html.matchAll(/href="https:\/\/app\.example\.com([^"]*)"/g)].map((m) => m[1]);
  expect(paths).toHaveLength(6);
  // The app redirects /login to /signin.
  expect(paths.filter((p) => p !== '/signin' && p !== '/login')).toEqual([]);
});
