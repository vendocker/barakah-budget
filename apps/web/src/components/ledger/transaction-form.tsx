'use client';

import {
  type Account,
  type Category,
  type CategoryKind,
  parseMajorToMinor,
  TransactionSchema,
} from '@barakah/shared';
import Link from 'next/link';
import { type FormEvent, useState } from 'react';
import { useI18n } from '@barakah/ui/i18n/client';
import { translateDataName } from '../../i18n/translate';
import { browserApi } from '../../lib/browser-api';
import { toDateString } from '../../lib/summary';
import { FormAlert, SelectField, TextField } from '../ui/field';
import { useMutation } from './use-mutation';

export function TransactionForm({
  ledgerId,
  currency,
  accounts,
  categories,
}: {
  ledgerId: string;
  currency: string;
  accounts: Account[];
  categories: Category[];
}) {
  const { t } = useI18n();
  const F = t.transactions.form;
  const { busy, message, errors, run, fail } = useMutation();
  const [kind, setKind] = useState<CategoryKind>('EXPENSE');
  const [saved, setSaved] = useState<string>();
  const usable = accounts.filter((a) => !a.archived);
  const choices = categories.filter((c) => c.kind === kind && !c.archived);

  if (usable.length === 0) {
    return (
      <p className="muted">
        {F.addAccountFirst} <Link href="/accounts">{F.goToAccounts}</Link>
      </p>
    );
  }

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setSaved(undefined);
    const form = e.currentTarget;
    const data = new FormData(form);
    const amountMinor = parseMajorToMinor(String(data.get('amount') ?? ''));
    if (!amountMinor) {
      fail({ amountMinor: [F.amountError] });
      return;
    }
    const ok = await run(() =>
      browserApi(`/ledgers/${ledgerId}/transactions`, TransactionSchema, {
        method: 'POST',
        body: {
          kind,
          accountId: data.get('accountId'),
          categoryId: data.get('categoryId') || null,
          amountMinor,
          occurredOn: data.get('occurredOn'),
          note: data.get('note'),
        },
      }),
    );
    if (ok) {
      form.reset();
      setSaved(kind === 'INCOME' ? F.savedIncome : F.savedExpense);
    }
  }

  return (
    <form className="form" onSubmit={onSubmit} noValidate aria-busy={busy}>
      <fieldset className="field" style={{ border: 0, padding: 0, margin: 0 }}>
        <legend className="field-label" style={{ marginBottom: '0.4rem' }}>
          {t.common.type}
        </legend>
        <div className="segmented">
          {(['EXPENSE', 'INCOME'] as const).map((k) => (
            <label key={k}>
              <input
                type="radio"
                name="kind"
                value={k}
                checked={kind === k}
                onChange={() => setKind(k)}
              />
              <span>{k === 'EXPENSE' ? t.kinds.moneyOut : t.kinds.moneyIn}</span>
            </label>
          ))}
        </div>
      </fieldset>
      <TextField
        label={F.amount(currency)}
        name="amount"
        inputMode="decimal"
        autoComplete="off"
        placeholder="0.00"
        className="input--money"
        required
        error={errors.amountMinor}
      />
      <div className="form-row">
        <SelectField label={F.account} name="accountId" error={errors.accountId}>
          {usable.map((a) => (
            <option key={a.id} value={a.id}>
              {a.name}
            </option>
          ))}
        </SelectField>
        <SelectField
          key={kind}
          label={F.category}
          name="categoryId"
          defaultValue=""
          error={errors.categoryId}
        >
          <option value="">{F.noCategory}</option>
          {choices.map((c) => (
            <option key={c.id} value={c.id}>
              {translateDataName(c.name, t)}
            </option>
          ))}
        </SelectField>
      </div>
      <div className="form-row">
        <TextField
          label={F.date}
          name="occurredOn"
          type="date"
          required
          defaultValue={toDateString(new Date())}
          suppressHydrationWarning
          error={errors.occurredOn}
        />
        <TextField
          label={F.note}
          name="note"
          maxLength={500}
          placeholder={F.notePlaceholder}
          error={errors.note}
        />
      </div>
      <FormAlert message={message} />
      <FormAlert message={saved} tone="success" />
      <button type="submit" className="btn" disabled={busy}>
        {busy ? F.saving : kind === 'INCOME' ? F.recordIncome : F.recordExpense}
      </button>
    </form>
  );
}
