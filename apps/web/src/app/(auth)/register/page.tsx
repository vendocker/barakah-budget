import type { Metadata } from 'next';
import Link from 'next/link';
import { AuthForm } from '../../../components/auth/auth-form';
import { Brand } from '../../../components/brand';
import { getI18n } from '@barakah/ui/i18n/server';

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return { title: t.meta.register };
}

export default async function RegisterPage() {
  const { t } = await getI18n();
  return (
    <div className="auth-card">
      <Brand label={t.common.brandHome} />
      <div className="stack-sm">
        <h1>{t.auth.registerTitle}</h1>
        <p className="muted">{t.auth.registerSubtitle}</p>
      </div>
      <AuthForm mode="register" />
      <p className="muted">
        {t.auth.haveAccount} <Link href="/login">{t.auth.signInLink}</Link>
      </p>
    </div>
  );
}
