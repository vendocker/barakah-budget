import type { PaymentMethod } from '@barakah/shared';
import { useI18n } from '@barakah/ui/i18n/client';
import { Banknote, CreditCard, Landmark } from 'lucide-react';

const ICON = {
  cash: Banknote,
  bkash: null,
  nagad: null,
  bank: Landmark,
  card: CreditCard,
} as const;

/** The compact payment mark shown beside each expense in Expenses.html. */
export function MethodBadge({ method }: { method: PaymentMethod }) {
  const { t } = useI18n();
  const Icon = ICON[method];
  const brand = method === 'bkash' || method === 'nagad';
  const style =
    method === 'bkash'
      ? { backgroundColor: 'rgba(226,19,110,0.16)', color: '#f28cb8' }
      : method === 'nagad'
        ? { backgroundColor: 'rgba(247,148,29,0.16)', color: '#f7b35c' }
        : undefined;
  return (
    <span
      aria-label={t.expenses.method[method]}
      title={t.expenses.method[method]}
      className={
        brand
          ? 'flex size-9 shrink-0 items-center justify-center rounded-xl text-[13px] font-semibold'
          : 'flex size-9 shrink-0 items-center justify-center rounded-xl bg-muted text-muted-foreground'
      }
      style={style}
    >
      {Icon ? (
        <Icon aria-hidden="true" className="size-[18px]" />
      ) : method === 'bkash' ? (
        'bK'
      ) : (
        'Ng'
      )}
    </span>
  );
}
