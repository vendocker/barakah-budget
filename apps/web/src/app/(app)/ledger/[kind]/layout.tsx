import { monthKey } from '@barakah/shared';
import { cookies } from 'next/headers';
import type { ReactNode } from 'react';
import { getI18n } from '@barakah/ui/i18n/server';
import { MonthCloseGate } from '../../../../components/savings/month-close-gate';
import { BottomNav } from '../../../../components/shell/bottom-nav';
import { MonthBar } from '../../../../components/shell/month-bar';
import { RememberOnboarded } from '../../../../components/shell/remember-onboarded';
import { SavedLocale } from '../../../../components/shell/saved-locale';
import { TopBar } from '../../../../components/shell/top-bar';
import { getLedgers, getMe } from '../../../../lib/ledger-data';
import { getEarliestMonth } from '../../../../lib/month-view';
import { openLedger } from '../../../../lib/open-ledger';
import { parseTheme, THEME_COOKIE } from '../../../../lib/theme';

export default async function LedgerLayout({
  children,
  params,
}: {
  children: ReactNode;
  params: Promise<{ kind: string }>;
}) {
  const [ledger, me, ledgers, { t }, jar] = await Promise.all([
    openLedger((await params).kind),
    getMe(),
    getLedgers(),
    getI18n(),
    cookies(),
  ]);
  const earliest = await getEarliestMonth(ledger.id, me.timezone);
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
        earliest={earliest}
      />
      <MonthBar timezone={me.timezone} earliest={earliest} />
      <main
        id="main"
        tabIndex={-1}
        className="flex flex-col gap-3.5 px-4 pt-1 pb-24 outline-none has-[.expenses-page]:min-h-0 has-[.expenses-page]:flex-1 has-[.expenses-page]:overflow-hidden has-[.expenses-page]:pb-[calc(78px+max(14px,env(safe-area-inset-bottom)))]"
      >
        {!ledger.canWrite && <p className="text-sm text-muted-foreground">{t.ledger.viewerNote}</p>}
        {!hasHousehold && (
          <p className="text-sm text-muted-foreground">{t.ledger.noHouseholdNote}</p>
        )}
        {children}
      </main>
      <MonthCloseGate
        key={ledger.id}
        ledgerId={ledger.id}
        currentMonth={monthKey(new Date(), me.timezone)}
        canWrite={ledger.canWrite}
      />
      <BottomNav kind={ledger.kind} timezone={me.timezone} earliest={earliest} />
    </>
  );
}
