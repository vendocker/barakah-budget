'use client';

import { AccountSchema, AccountTypeSchema, parseMajorToMinor } from '@barakah/shared';
import type { FormEvent } from 'react';
import { useI18n } from '@barakah/ui/i18n/client';
import { browserApi } from '../../lib/browser-api';
import { FormAlert, SelectField, TextField } from '../ui/field';
import { useMutation } from './use-mutation';

export function AccountForm({ ledgerId, currency }: { ledgerId: string; currency: string }) {
  const { t } = useI18n();
  const F = t.accounts.form;
  const { busy, message, errors, run, fail } = useMutation();

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const data = new FormData(form);
    const opening = String(data.get('opening') ?? '').trim();
    const negative = opening.startsWith('-');
    const minor = opening === '' ? 0 : parseMajorToMinor(negative ? opening.slice(1) : opening);
    if (minor === null) {
      fail({ openingBalanceMinor: [F.openingError] });
      return;
    }
    const ok = await run(() =>
      browserApi(`/ledgers/${ledgerId}/accounts`, AccountSchema, {
        method: 'POST',
        body: {
          name: data.get('name'),
          type: data.get('type'),
          openingBalanceMinor: negative ? -minor : minor,
        },
      }),
    );
    if (ok) form.reset();
  }

  return (
    <form className="form" onSubmit={onSubmit} noValidate aria-busy={busy}>
      <TextField
        label={t.common.name}
        name="name"
        required
        placeholder={F.namePlaceholder}
        error={errors.name}
      />
      <SelectField label={t.common.type} name="type" defaultValue="CASH" error={errors.type}>
        {AccountTypeSchema.options.map((value) => (
          <option key={value} value={value}>
            {t.accountTypes[value]}
          </option>
        ))}
      </SelectField>
      <TextField
        label={F.opening(currency)}
        name="opening"
        inputMode="decimal"
        autoComplete="off"
        placeholder="0.00"
        className="input--money"
        hint={F.openingHint}
        error={errors.openingBalanceMinor}
      />
      <FormAlert message={message} />
      <button type="submit" className="btn" disabled={busy}>
        {busy ? t.common.adding : F.submit}
      </button>
    </form>
  );
}
