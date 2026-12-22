import type { Metadata } from 'next';
import Link from 'next/link';
import { AuthForm } from '../../../components/auth/auth-form';
import { Brand } from '../../../components/brand';
import { getI18n } from '@barakah/ui/i18n/server';

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return { title: t.meta.signIn };
}

export default async function LoginPage() {
  const { t } = await getI18n();
  return (
    <div className="auth-card">
      <Brand label={t.common.brandHome} />
      <div className="stack-sm">
        <h1>{t.auth.loginTitle}</h1>
        <p className="muted">{t.auth.loginSubtitle}</p>
      </div>
      <AuthForm mode="login" />
      <p className="muted">
        {t.auth.newHere} <Link href="/register">{t.auth.createLink}</Link>
      </p>
    </div>
  );
}
