import type { ReactNode } from 'react';
import { AppNav } from '../../components/app/app-nav';
import { SignOutButton } from '../../components/app/sign-out-button';
import { Brand } from '../../components/brand';
import { LanguageSwitcher } from '../../components/i18n/language-switcher';
import { getI18n } from '@barakah/ui/i18n/server';
import { getMe } from '../../lib/ledger-data';

export default async function AppLayout({ children }: { children: ReactNode }) {
  const [user, { t }] = await Promise.all([getMe(), getI18n()]);
  const initials = user.name
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase())
    .join('');

  return (
    <>
      <a href="#main" className="skip-link">
        {t.common.skipToContent}
      </a>
      <header className="topbar">
        <div className="container topbar-inner">
          <Brand href="/dashboard" label={t.common.brandHome} />
          <AppNav />
          <div className="user">
            <LanguageSwitcher />
            <span className="avatar" aria-hidden="true">
              {initials}
            </span>
            <span className="user-name muted">
              <span className="sr-only">{t.nav.signedInAs(user.name)}</span>
              <span aria-hidden="true">{user.name}</span>
            </span>
            <SignOutButton />
          </div>
        </div>
      </header>
      <main id="main" className="container page" tabIndex={-1}>
        {children}
      </main>
    </>
  );
}
