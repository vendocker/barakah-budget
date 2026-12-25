import { I18nProvider } from '@barakah/ui/i18n/client';
import { dictionaries } from '@barakah/ui/i18n/dictionaries';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import HomePage from './page';

vi.mock('next/server', () => ({ connection: async () => undefined }));
vi.mock('next/navigation', () => ({ useRouter: () => ({ refresh: vi.fn() }) }));
vi.mock('@barakah/ui/i18n/server', () => ({ getI18n: async () => ({ t: dictionaries.en }) }));
vi.mock('../config/env', () => ({
  loadSiteEnv: () => ({ APP_URL: 'https://app.example.com', DOCS_URL: 'https://docs.example.com' }),
}));

const page = async (locale: 'bn' | 'en') =>
  renderToStaticMarkup(<I18nProvider locale={locale}>{await HomePage()}</I18nProvider>);

describe('landing page', () => {
  it('renders every section and keeps runtime app and documentation destinations', async () => {
    const html = await page('en');
    expect(html).toContain('If your income stopped today');
    expect(html).toContain('Defaulted bank loans');
    expect(html).toContain('Spend with intention');
    expect(html).toContain('Build a saving habit');
    expect(html).toContain('Frequently asked questions');
    expect(html).toContain('Choose what works for you');
    expect(html).toContain('href="https://app.example.com/signin"');
    expect(html).toContain('href="https://docs.example.com"');
    expect(html).toContain('https://biniyogbriddhi.com/');
    expect(html).toContain('rel="noopener"');
  });

  it('sends Privacy to the privacy page of the app', async () => {
    const html = await page('en');
    expect(html).toContain('href="https://app.example.com/privacy"');
    expect(html).not.toContain('SECURITY.md');
  });

  it.each(['bn', 'en'] as const)('sells nothing that cannot be bought yet (%s)', async (locale) => {
    const html = await page(locale);
    expect(html).not.toMatch(/bKash|Nagad/);
    expect(html).not.toMatch(/৳(200|1,000|2,000|২০০|১,০০০|২,০০০)(?![\d০-৯,])/);
    expect(html).not.toMatch(/one command|এক কমান্ডে/i);
  });

  it.each([
    ['bn', 'সাদাকা', 'প্রতিদিন খরচ লিখুন', 'নিজের সার্ভারে, আমরা বসিয়ে দেব'],
    ['en', 'Sadaqah', 'Record spending daily', 'We can set it up on your server'],
  ] as const)('marks each part that is not built yet (%s)', async (locale, ...parts) => {
    const html = await page(locale);
    const marked = html.split('class="landing-soon"').slice(0, -1);
    expect(marked).toHaveLength(parts.length);
    // Nothing else starts between the part and its mark.
    parts.forEach((part, i) =>
      expect(
        marked[i]
          ?.split(/<(?:article|li)[ >]/)
          .findLast((x) => x.includes('<h3>') || x.includes('<strong>')),
      ).toContain(part),
    );
  });

  it('says who can read the records, as the privacy page does', async () => {
    expect(await page('en')).toContain('Whoever runs the server can technically read');
  });
});
