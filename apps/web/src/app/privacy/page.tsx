import { getI18n } from '@barakah/ui/i18n/server';
import type { Metadata } from 'next';
import Link from 'next/link';
import { loadWebEnv } from '../../config/env';

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return { title: t.privacy.title };
}

export default async function PrivacyPage() {
  const { t } = await getI18n();
  const p = t.privacy;
  const ruling = loadWebEnv().RELIGIOUS_CONTENT_ENABLED ? p.ruling : p.rulingWithoutSources;
  const sections = [
    { title: p.personalTitle, body: [p.personal] },
    { title: p.operatorTitle, body: [p.operator1, p.operator2, p.noEncryption] },
    { title: p.dataTitle, body: [p.data] },
    { title: p.rulingTitle, body: [ruling] },
    { title: p.deleteTitle, body: [p.delete] },
  ];
  return (
    <main id="main" className="flex min-h-dvh flex-col gap-6 px-6 py-8">
      <header className="flex flex-col gap-2">
        <p className="text-sm font-medium text-muted-foreground">{t.common.appName}</p>
        <h1 className="font-sans text-[26px] font-semibold text-heading">{p.title}</h1>
        <p className="text-muted-foreground">{p.intro}</p>
      </header>
      {sections.map(({ title, body }) => (
        <section key={title} className="flex flex-col gap-2">
          <h2 className="font-sans text-lg font-semibold text-heading">{title}</h2>
          {body.map((text) => (
            <p key={text}>{text}</p>
          ))}
        </section>
      ))}
      <Link
        href="/"
        className="flex min-h-11 items-center self-start text-primary hover:text-primary"
      >
        {p.back}
      </Link>
    </main>
  );
}
