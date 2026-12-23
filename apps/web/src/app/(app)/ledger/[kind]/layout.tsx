import { cookies } from 'next/headers';
import { notFound, redirect } from 'next/navigation';
import type { ReactNode } from 'react';
import { LedgerKindSchema } from '@barakah/shared';
import { getI18n } from '@barakah/ui/i18n/server';
import { BottomNav } from '../../../../components/shell/bottom-nav';
import { MonthBar } from '../../../../components/shell/month-bar';
import { RememberOnboarded } from '../../../../components/shell/remember-onboarded';
import { SavedLocale } from '../../../../components/shell/saved-locale';
import { TopBar } from '../../../../components/shell/top-bar';
import { getLedgers, getMe, getSelectedHousehold } from '../../../../lib/ledger-data';
import { pickHousehold } from '../../../../lib/ledgers';
import { parseTheme, THEME_COOKIE } from '../../../../lib/theme';

export default async function LedgerLayout({
  children,
  params,
}: {
  children: ReactNode;
  params: Promise<{ kind: string }>;
}) {
  const kind = LedgerKindSchema.safeParse((await params).kind);
  if (!kind.success) notFound();

  const [me, ledgers, selected, { t }, jar] = await Promise.all([
    getMe(),
    getLedgers(),
    getSelectedHousehold(),
    getI18n(),
    cookies(),
  ]);
  const ledger =
    kind.data === 'household'
      ? pickHousehold(ledgers, selected)
      : ledgers.find((l) => l.kind === 'personal');
  if (!ledger) {
    // Everyone has a personal ledger; a household is optional.
    if (kind.data === 'household') redirect('/');
    throw new Error('No personal ledger found for this account');
  }

  const hasHousehold = ledgers.some((l) => l.household);

  return (
    <>
      <SavedLocale saved={me.locale} />
      {hasHousehold && <RememberOnboarded />}
      <TopBar
        me={me}
        ledgers={ledgers}
        ledger={ledger}
        theme={parseTheme(jar.get(THEME_COOKIE)?.value)}
      />
      <MonthBar timezone={me.timezone} />
      <main id="main" tabIndex={-1} className="flex flex-col gap-3.5 px-4 pt-1 pb-24 outline-none">
        {!ledger.canWrite && <p className="text-sm text-muted-foreground">{t.ledger.viewerNote}</p>}
        {!hasHousehold && (
          <p className="text-sm text-muted-foreground">{t.ledger.noHouseholdNote}</p>
        )}
        {children}
      </main>
      <BottomNav kind={kind.data} timezone={me.timezone} />
    </>
  );
}
