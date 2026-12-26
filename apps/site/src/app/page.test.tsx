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
  it.each([
    ['bn', 'Play Store থেকে ডাউনলোড না করেই ইনস্টল করা যায়'],
    ['en', 'installs without needing the Play Store'],
  ] as const)(
    'explains Play Store-free installation in the phone caption (%s)',
    async (locale, copy) => {
      const html = await page(locale);
      const caption = html.match(/<p class="landing-phone-caption">([\s\S]*?)<\/p>/)?.[1];

      expect(caption).toContain(copy);
      expect(caption).not.toMatch(/coming soon|শিগগিরই আসছে/i);
    },
  );

  it('distinguishes the Bangla Cloud plan from the hosting option', async () => {
    const html = await page('bn');
    expect(html).toContain('<h3>ক্লাউড</h3>');
    expect(html).toContain('<h3>অথবা আমাদের ক্লাউডে</h3>');
  });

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
    expect(html).toContain('rel="noopener noreferrer"');
  });

  it.each(['bn', 'en'] as const)(
    'says on the deposit, cyber and AI cards only what their reports say (%s)',
    async (locale) => {
      const html = await page(locale);
      const cards = html.match(/<article\b[^>]*>[\s\S]*?<\/article>/g) ?? [];
      const bn = locale === 'bn';
      const deposit = cards.find((card) =>
        card.includes(bn ? 'টাকা রেখেও তুলতে না পারা' : 'Deposits hard to withdraw'),
      );
      expect(deposit).toContain('https://en.prothomalo.com/business/local/za8rk7jfh7');
      expect(deposit).toContain(bn ? 'প্রথম আলো · সেপ্টেম্বর ২০২৬' : 'Prothom Alo · September 2026');
      expect(deposit).toContain(bn ? '৳৫,০০০ কোটি' : 'Tk 5,000 crore');
      expect(deposit).toContain(
        bn ? 'ব্যক্তিগত আমানতের আসল টাকা' : 'principal of individual depositors',
      );
      expect(html).not.toContain('/business/banks/400014/');
      const cyber = cards.find((card) => card.includes(bn ? '৩৪টি ব্যাংক' : '34 banks'));
      expect(cyber).toContain(
        'https://www.thedailystar.net/business/news/krishi-bank-customers-lose-about-tk-3cr-cyberattack-4366411',
      );
      expect(cyber).toContain(bn ? '৩,৬০০' : '3,600');
      expect(cyber).toContain(bn ? 'প্রায় ৳৩ কোটি' : 'about Tk 3 crore');
      expect(cyber).toContain(
        bn
          ? 'The Daily Star · ডিসেম্বর ২০২৬ · কৃষি ব্যাংক'
          : 'The Daily Star · December 2026 · Krishi Bank',
      );
      // The earlier report counted 25 banks.
      expect(html).not.toContain('4365911');
      const ai = cards.find((card) =>
        card.includes(bn ? 'AI আর অফিসের চাকরি' : 'AI and office jobs'),
      );
      expect(ai).toContain(
        bn
          ? 'কাস্টমার সার্ভিস, ডেটা এন্ট্রি, সফটওয়্যার সাপোর্ট'
          : 'customer service, data entry and software support',
      );
      expect(ai).not.toMatch(/তথ্যপ্রযুক্তি|business services/);
    },
  );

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

  // Until a scholar has looked at it: issue #36.
  it.each(['bn', 'en'] as const)('sends nobody to an investment site (%s)', async (locale) => {
    expect(await page(locale)).not.toMatch(/biniyog|বিনিয়োগ বৃদ্ধি/i);
  });

  it.each(['bn', 'en'] as const)('promises nothing we have not shown (%s)', async (locale) => {
    const html = await page(locale);
    expect(html).not.toMatch(/ব্যাকআপ|backup/i);
    expect(html).not.toMatch(/২ মিনিট|two minutes/i);
    // Sign-in mails and codes pass through other services, also on a server of your own.
    expect(html).not.toMatch(/শুধু আপনার (কাছে|সার্ভারে)|Your data stays/);
  });

  it.each([
    ['bn', 'নিজের সার্ভারে, আমরা বসিয়ে দেব'],
    ['en', 'We can set it up on your server'],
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

  it.each([
    ['bn', 'রাতের রিমাইন্ডার', 'শিগগিরই আসছে'],
    ['en', 'evening reminder', 'coming soon'],
  ] as const)(
    'offers the evening reminder as something that is there (%s)',
    async (locale, reminder, soon) => {
      const answer = (await page(locale)).split(reminder)[1]?.split('</p>')[0];
      expect(answer).toBeDefined();
      expect(answer).not.toContain(soon);
    },
  );

  it('says who can read the records, as the privacy page does', async () => {
    expect(await page('en')).toContain('Whoever runs the server can technically read');
  });
});
