'use client';

import { AuthUserSchema, PASSWORD_MIN } from '@barakah/shared';
import { useRouter } from 'next/navigation';
import { type FormEvent, useState } from 'react';
import { useI18n } from '@barakah/ui/i18n/client';
import { translateFieldErrors } from '../../i18n/translate';
import { browserApi } from '../../lib/browser-api';
import { describeFailure, isOffline } from '../../lib/messages';
import { FormAlert, TextField } from '../ui/field';

/** Register/login form: posts to the API (which sets the session cookie), then opens the ledger. */
export function AuthForm({ mode }: { mode: 'login' | 'register' }) {
  const router = useRouter();
  const { t, locale } = useI18n();
  const [busy, setBusy] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [message, setMessage] = useState<string>();
  const [errors, setErrors] = useState<Record<string, string[]>>({});

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setBusy(true);
    setMessage(undefined);
    setErrors({});
    const body = Object.fromEntries(new FormData(e.currentTarget));
    const res = await browserApi(`/auth/${mode}`, AuthUserSchema, { method: 'POST', body });
    if (res.ok) {
      // A new profile starts in Bangla: keep the language this person signed up in.
      if (mode === 'register') {
        await browserApi('/me', AuthUserSchema, { method: 'PATCH', body: { locale } });
      }
      router.replace('/');
      router.refresh();
      return;
    }
    setBusy(false);
    setErrors(translateFieldErrors(res.errors, t) ?? {});
    setMessage(describeFailure(res, t, { offline: isOffline() }));
  }

  const isRegister = mode === 'register';
  const pwId = `${mode}-password`;
  return (
    <form className="form" onSubmit={onSubmit} noValidate aria-busy={busy}>
      {isRegister && (
        <TextField
          label={t.auth.name}
          name="name"
          autoComplete="name"
          required
          error={errors.name}
        />
      )}
      <TextField
        label={t.auth.email}
        name="email"
        type="email"
        autoComplete="email"
        inputMode="email"
        required
        error={errors.email}
      />
      <div className="field">
        <label className="field-label" htmlFor={pwId}>
          {t.auth.password}
        </label>
        <div className="input-group">
          <input
            id={pwId}
            className="input"
            name="password"
            type={showPassword ? 'text' : 'password'}
            autoComplete={isRegister ? 'new-password' : 'current-password'}
            required
            aria-invalid={errors.password ? true : undefined}
            aria-describedby={
              [errors.password ? `${pwId}-error` : '', isRegister ? `${pwId}-hint` : '']
                .filter(Boolean)
                .join(' ') || undefined
            }
          />
          <button
            type="button"
            className="btn btn--ghost btn--sm"
            aria-pressed={showPassword}
            aria-controls={pwId}
            aria-label={t.auth.showPassword}
            onClick={() => setShowPassword((v) => !v)}
          >
            {showPassword ? t.auth.hide : t.auth.show}
          </button>
        </div>
        {errors.password && (
          <span id={`${pwId}-error`} className="field-error">
            {errors.password.join(' ')}
          </span>
        )}
        {isRegister && (
          <span id={`${pwId}-hint`} className="field-hint">
            {t.auth.passwordHint(PASSWORD_MIN)}
          </span>
        )}
      </div>
      <FormAlert message={message} />
      <button type="submit" className="btn btn--block" disabled={busy}>
        {busy ? t.auth.wait : isRegister ? t.auth.submitRegister : t.auth.submitLogin}
      </button>
    </form>
  );
}
