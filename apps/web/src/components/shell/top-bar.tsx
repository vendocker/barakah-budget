import type { AuthUser, LedgerSummary } from '@barakah/shared';
import type { Theme } from '../../lib/theme';
import { AppMenu } from './app-menu';
import { LedgerSwitch } from './ledger-switch';

export function TopBar({
  me,
  ledgers,
  ledger,
  theme,
  earliest,
}: {
  me: AuthUser;
  ledgers: LedgerSummary[];
  /** The ledger on screen. */
  ledger: LedgerSummary;
  theme: Theme;
  /** The first month of that ledger. */
  earliest: string | null;
}) {
  return (
    <header className="flex items-center gap-2 px-4 pt-3 pb-2">
      <AppMenu me={me} ledgers={ledgers} currentId={ledger.id} theme={theme} earliest={earliest} />
      <LedgerSwitch
        kind={ledger.kind}
        hasHousehold={ledgers.some((l) => l.household)}
        timezone={me.timezone}
        earliest={earliest}
      />
    </header>
  );
}
