import type { Metadata } from 'next';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { connection } from 'next/server';
import { Brand, BrandLogo } from '@barakah/ui/brand';
import { LanguageSwitcher } from '@barakah/ui/language-switcher';
import { RunwayCalculator } from '../components/landing/runway-calculator';
import { loadWebEnv } from '../config/env';
import { getI18n } from '@barakah/ui/i18n/server';
import { fetchHealth } from '../lib/api';
import { getOnboarded, getSelectedHousehold, getSignedInLedgers } from '../lib/ledger-data';
import { homeTarget } from '../lib/ledgers';

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return { title: { absolute: t.meta.homeTitle } };
}

const PILLAR_ICONS = ['◎', '◈', '◇'];

export default async function HomePage() {
  await connection();
  const ledgers = await getSignedInLedgers();
  if (ledgers) {
    const [selected, onboarded] = await Promise.all([getSelectedHousehold(), getOnboarded()]);
    redirect(homeTarget(ledgers, selected, onboarded));
  }

  const { t } = await getI18n();
  const env = loadWebEnv();
  const health = await fetchHealth(env.API_INTERNAL_URL);
  const status = !health ? 'down' : health.db === 'up' ? 'up' : 'degraded';
  const L = t.landing;

  return (
    <>
      <a href="#main" className="skip-link">
        {t.common.skipToContent}
      </a>
      <div className="container">
        <header className="site-header">
          <Brand label={t.common.brandHome} />
          <nav aria-label={L.navLabel} className="cluster site-nav">
            <LanguageSwitcher />
            <Link href="/signin" className="btn btn--ghost">
              {t.common.signIn}
            </Link>
            <Link href="/signin" className="btn btn--secondary">
              {t.common.createAccount}
            </Link>
          </nav>
        </header>

        <main id="main">
          <section className="hero" aria-labelledby="hero-title">
            <div className="hero-copy">
              <p className="eyebrow">{L.eyebrow}</p>
              <h1 id="hero-title">
                {L.titleLead} <em>{L.titleEmphasis}</em>
              </h1>
              <p className="lede">{L.lede}</p>
              <ul className="hero-points">
                {L.points.map((p) => (
                  <li key={p}>{p}</li>
                ))}
              </ul>
            </div>
            <RunwayCalculator />
          </section>

          <section className="section" aria-labelledby="pillars-title">
            <h2 id="pillars-title" className="section-title">
              {L.pillarsTitle}
            </h2>
            <div className="grid-cards">
              {L.pillars.map((p, i) => (
                <article key={p.title} className="card feature">
                  <span className="feature-icon" aria-hidden="true">
                    {PILLAR_ICONS[i]}
                  </span>
                  <h3>{p.title}</h3>
                  <p className="muted">{p.body}</p>
                </article>
              ))}
            </div>
          </section>

          <section className="section" aria-labelledby="how-title">
            <h2 id="how-title" className="section-title">
              {L.howTitle}
            </h2>
            <ol className="steps">
              {L.steps.map((s, i) => (
                <li key={s.title} className="step">
                  <span className="step-num step-num--lg" aria-hidden="true">
                    {i + 1}
                  </span>
                  <h3>{s.title}</h3>
                  <p className="muted">{s.body}</p>
                </li>
              ))}
            </ol>
            <div className="cluster" style={{ marginTop: 'var(--space-5)' }}>
              <Link href="/signin" className="btn">
                {L.startBudget}
              </Link>
              <Link href="/signin" className="btn btn--secondary">
                {L.haveAccount}
              </Link>
            </div>
          </section>
        </main>

        <footer className="site-footer">
          <span className="footer-brand">
            <BrandLogo size={28} alt={t.common.logoAlt} />
            <span>{L.footerNote}</span>
          </span>
          <span
            className={`badge ${status === 'up' ? 'badge--income' : status === 'down' ? 'badge--expense' : 'badge--gold'}`}
          >
            <span className="dot" aria-hidden="true" />
            {status === 'up'
              ? L.statusUp(health?.version ?? '')
              : status === 'degraded'
                ? L.statusDegraded
                : L.statusDown}
            {env.APP_ENV !== 'production' && ` · ${env.APP_ENV}`}
          </span>
        </footer>
      </div>
    </>
  );
}
