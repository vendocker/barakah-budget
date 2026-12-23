'use client';

import { CategorySchema } from '@barakah/shared';
import type { FormEvent } from 'react';
import { useI18n } from '@barakah/ui/i18n/client';
import { browserApi } from '../../lib/browser-api';
import { FormAlert, SelectField, TextField } from '../ui/field';
import { useMutation } from './use-mutation';

export function CategoryForm({ ledgerId }: { ledgerId: string }) {
  const { t } = useI18n();
  const F = t.categories.form;
  const { busy, message, errors, run } = useMutation();

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const data = new FormData(form);
    const ok = await run(() =>
      browserApi(`/ledgers/${ledgerId}/categories`, CategorySchema, {
        method: 'POST',
        body: { name: data.get('name'), kind: data.get('kind') },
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
      <SelectField label={F.usedFor} name="kind" defaultValue="EXPENSE" error={errors.kind}>
        <option value="EXPENSE">{F.expenseOption}</option>
        <option value="INCOME">{F.incomeOption}</option>
      </SelectField>
      <FormAlert message={message} />
      <button type="submit" className="btn" disabled={busy}>
        {busy ? t.common.adding : F.submit}
      </button>
    </form>
  );
}
