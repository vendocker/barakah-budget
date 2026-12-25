import { I18nProvider } from '@barakah/ui/i18n/client';
import { dictionaries } from '@barakah/ui/i18n/dictionaries';
import { renderToStaticMarkup } from 'react-dom/server';
import { expect, it, vi } from 'vitest';
import HomePage from './page';

vi.mock('next/server', () => ({ connection: async () => undefined }));
vi.mock('next/navigation', () => ({ useRouter: () => ({ refresh: vi.fn() }) }));
vi.mock('@barakah/ui/i18n/server', () => ({ getI18n: async () => ({ t: dictionaries.en }) }));
vi.mock('../config/env', () => ({
  loadSiteEnv: () => ({ APP_URL: 'https://app.example.com', DOCS_URL: 'https://docs.example.com' }),
}));

it('renders the eight landing sections and keeps runtime app and documentation destinations', async () => {
  const html = renderToStaticMarkup(<I18nProvider locale="en">{await HomePage()}</I18nProvider>);
  expect(html).toContain('If your income stopped today');
  expect(html).toContain('Defaulted bank loans');
  expect(html).toContain('Spend with intention');
  expect(html).toContain('Build a saving habit');
  expect(html).toContain('Frequently asked questions');
  expect(html).toContain('Choose what works for you');
  expect(html.match(/https:\/\/app\.example\.com\/signin/g)).toHaveLength(2);
  expect(html).toContain('https://app.example.com/login');
  expect(html).toContain('https://docs.example.com');
  expect(html).toContain('https://biniyogbriddhi.com/');
  expect(html).toContain('rel="noopener"');
});
