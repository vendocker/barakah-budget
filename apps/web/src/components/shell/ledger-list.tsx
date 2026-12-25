import type { LedgerSummary } from '@barakah/shared';
import { useI18n } from '@barakah/ui/i18n/client';
import { cn } from '@barakah/ui/lib/utils';
import { Check, Eye, House, Lock } from 'lucide-react';
import { menuRow } from './menu-row';

/** Every ledger the user can open: the households first, then their own. */
export function LedgerList({
  ledgers,
  currentId,
  disabled,
  onSelect,
}: {
  ledgers: LedgerSummary[];
  currentId: string;
  disabled?: boolean;
  onSelect: (ledger: LedgerSummary) => void;
}) {
  const { t } = useI18n();
  const rows = [...ledgers.filter((l) => l.household), ...ledgers.filter((l) => !l.household)];
  return rows.map((l) => {
    const current = l.id === currentId;
    const Icon = !l.household ? Lock : l.canWrite ? House : Eye;
    const name = l.household?.name ?? t.ledger.personal;
    return (
      <button
        key={l.id}
        type="button"
        data-slot="button"
        aria-current={current ? 'true' : undefined}
        // Not `disabled`: the row just pressed would lose the focus.
        aria-disabled={disabled}
        onClick={() => !disabled && onSelect(l)}
        className={cn(menuRow, current && 'bg-inset')}
      >
        <Icon aria-hidden="true" className={current ? 'text-primary' : 'text-muted-foreground'} />
        <span className="min-w-0 flex-1 wrap-break-word">
          {l.household && !l.canWrite ? t.ledger.viewOnly(name) : name}
        </span>
        {current && <Check aria-hidden="true" className="text-primary" />}
      </button>
    );
  });
}
