'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { useI18n } from '@barakah/ui/i18n/client';
import { browserApi } from '../../lib/browser-api';

export function SignOutButton() {
  const router = useRouter();
  const { t } = useI18n();
  const [busy, setBusy] = useState(false);
  return (
    <button
      type="button"
      className="btn btn--secondary btn--sm"
      disabled={busy}
      onClick={async () => {
        setBusy(true);
        await browserApi('/auth/logout', null, { method: 'POST' });
        router.replace('/login');
        router.refresh();
      }}
    >
      {busy ? t.common.signingOut : t.common.signOut}
    </button>
  );
}
