'use client';

import { useI18n } from '@barakah/ui/i18n/client';
import { House } from 'lucide-react';
import { CreateHouseholdForm } from './create-household-form';
import { IconCard } from './icon-card';

/**
 * Starts a household the person runs as a partner. For someone with no household and for someone
 * who only views others'.
 */
export function StartOwnHousehold() {
  const { t } = useI18n();
  return (
    <IconCard
      icon={House}
      tone="primary"
      title={t.household.startOwnTitle}
      body={t.household.startOwnBody}
    >
      <CreateHouseholdForm />
    </IconCard>
  );
}
