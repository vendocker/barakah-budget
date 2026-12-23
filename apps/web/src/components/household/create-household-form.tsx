'use client';

import { HOUSEHOLD_NAME_MAX } from '@barakah/shared';
import { Button } from '@barakah/ui/components/ui/button';
import { Input } from '@barakah/ui/components/ui/input';
import { useI18n } from '@barakah/ui/i18n/client';
import { Plus } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { type FormEvent, useId, useState } from 'react';
import { createHousehold } from '../../lib/household-actions';
import { FormError } from '../auth/parts';
import { useHouseholdAction } from './use-household-action';

/** Starts a household and opens its ledger. */
export function CreateHouseholdForm() {
  const { t } = useI18n();
  const router = useRouter();
  const id = useId();
  const [name, setName] = useState('');
  const { busy, error, setFailure, run } = useHouseholdAction();

  function submit(e: FormEvent) {
    e.preventDefault();
    const trimmed = name.trim();
    if (!trimmed) {
      setFailure('nameRequired');
      return;
    }
    run(() => createHousehold(trimmed), { onSuccess: () => router.replace('/ledger/household') });
  }

  return (
    <form onSubmit={submit} className="flex flex-col gap-3.5">
      <label htmlFor={id} className="text-sm font-medium">
        {t.onboarding.nameLabel}
      </label>
      <Input
        id={id}
        value={name}
        onChange={(e) => setName(e.target.value)}
        placeholder={t.onboarding.namePlaceholder}
        maxLength={HOUSEHOLD_NAME_MAX}
        autoComplete="off"
      />
      {error && <FormError>{error}</FormError>}
      <Button type="submit" disabled={busy}>
        <Plus aria-hidden="true" />
        {busy ? t.onboarding.creating : t.onboarding.create}
      </Button>
    </form>
  );
}
