'use client';

import { formatTaka, type LedgerStatus, type PlanItem, statusInputOf } from '@barakah/shared';
import { useI18n } from '@barakah/ui/i18n/client';
import { cn } from '@barakah/ui/lib/utils';
import { Check, Heart, Shield, Target } from 'lucide-react';
import type { ReactNode } from 'react';
import { useListHeading } from '../ledger/use-focus';
import { AddItem } from './add-item-form';
import { itemTotal, PlanItemRow } from './plan-item-row';
import { useSource } from './sources-sheet';

/** In the order to spend in: the saving goal comes before the wants. */
const GROUPS = [
  ['necessity', Shield, 'text-primary'],
  ['need', Check, 'text-foreground'],
  ['goal', Target, 'text-savings'],
  ['want', Heart, 'text-spending'],
] as const;

interface PlanProps {
  ledgerId: string;
  month: string;
  items: PlanItem[];
  status: LedgerStatus;
  canWrite: boolean;
}

/**
 * The plan tab (Plan.html). Unsaved drafts belong to one ledger and month: switching either starts
 * afresh.
 */
export function PlanGroups(props: PlanProps) {
  return <Plan key={`${props.ledgerId}:${props.month}`} {...props} />;
}

function Plan({ ledgerId, month, items, status, canWrite }: PlanProps) {
  const { t, locale } = useI18n();
  const heading = useListHeading(items.length);
  const { button, source } = useSource('order', t.plan.orderSource);

  return (
    // Room to scroll the last row out from under the add button.
    <div className={cn('flex flex-col gap-3.5', canWrite && 'pb-16')}>
      <div className="flex items-center justify-between gap-2">
        <h1
          ref={heading}
          tabIndex={-1}
          className="font-sans text-lg leading-6! font-semibold shadow-none! outline-none"
        >
          {t.plan.title}
        </h1>
        {button}
      </div>
      {source}
      {items.length === 0 && status.savingGoal === 0 && (
        <p className="text-sm text-muted-foreground">{t.plan.empty}</p>
      )}
      {GROUPS.map(([key, Icon, colour]) => {
        const rows = items.filter((i) => i.tier === key);
        if (key !== 'goal' && rows.length === 0) return null;
        const total = rows.reduce((sum, i) => sum + itemTotal(i), 0);
        return (
          <Group
            key={key}
            title={
              <h2
                className={cn(
                  'flex items-center gap-2 px-3.5 py-2.5 font-sans text-sm leading-5! font-semibold',
                  colour,
                )}
              >
                <Icon aria-hidden="true" className="size-4 shrink-0" />
                {t.plan.group[key]}
                {key !== 'goal' && (
                  <span className="ms-auto font-medium text-muted-foreground">
                    {formatTaka(total, locale)}
                  </span>
                )}
              </h2>
            }
          >
            {key === 'goal' ? (
              <div className="flex items-center justify-between gap-3 border-0 border-t border-solid border-border px-3.5 py-3 text-[15px] leading-[22px]!">
                <span>{t.plan.goalRow}</span>
                <span>{formatTaka(status.savingGoal, locale)}</span>
              </div>
            ) : (
              <ul className="m-0 list-none p-0">
                {rows.map((item) => (
                  <PlanItemRow key={item.id} ledgerId={ledgerId} item={item} canWrite={canWrite} />
                ))}
              </ul>
            )}
          </Group>
        );
      })}
      {canWrite && (
        <AddItem ledgerId={ledgerId} month={month} statusInput={statusInputOf(status)} />
      )}
    </div>
  );
}

function Group({ title, children }: { title: ReactNode; children: ReactNode }) {
  return (
    <section className="overflow-hidden rounded-2xl border border-solid border-border bg-card">
      {title}
      {children}
    </section>
  );
}
