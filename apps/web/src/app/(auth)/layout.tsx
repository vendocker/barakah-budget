import type { ReactNode } from 'react';
import { Brand, BrandLogo } from '../../components/brand';
import { LanguageSwitcher } from '../../components/i18n/language-switcher';
import { getI18n } from '@barakah/ui/i18n/server';

export default async function AuthLayout({ children }: { children: ReactNode }) {
  const { t } = await getI18n();
  return (
    <div className="auth-shell">
      <aside className="auth-aside">
        <Brand label={t.common.brandHome} />
        <div className="stack">
          <BrandLogo size={96} alt={t.common.logoAlt} />
          <blockquote>
            {t.auth.asideQuote}
            <p className="muted auth-aside-body">{t.auth.asideBody}</p>
          </blockquote>
        </div>
        <p className="faint">{t.auth.asideFoot}</p>
      </aside>
      <main id="main" className="auth-main">
        <div className="auth-topbar">
          <LanguageSwitcher />
        </div>
        {children}
      </main>
    </div>
  );
}
