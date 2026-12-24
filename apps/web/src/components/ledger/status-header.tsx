'use client';

import { formatTaka, goalShortfall, type LedgerStatus } from '@barakah/shared';
import { useI18n } from '@barakah/ui/i18n/client';
import { cn } from '@barakah/ui/lib/utils';

const TILES = [
  ['income', ''],
  ['spent', 'text-spending'],
  ['saved', 'text-savings'],
] as const;

const label = 'text-[13px] leading-[18px]! text-muted-foreground';

/** Where the month stands, above every tab (the status card in Plan.html). */
export function StatusHeader({ status }: { status: LedgerStatus }) {
  const { t, locale } = useI18n();
  const taka = (paisa: number) => formatTaka(paisa, locale);
  const { saved, savingGoal } = status;
  const shortfall = goalShortfall(status);
  const progress = Math.min(100, Math.max(0, (saved / savingGoal) * 100));

  return (
    <section
      aria-label={t.status.title}
      className="rounded-[18px] border border-solid border-border bg-card p-4"
    >
      <dl className="m-0 flex flex-col gap-3">
        <div>
          <dt className={label}>{t.status.availableNow}</dt>
          <dd className="m-0 mt-1.5 text-[34px] leading-[46px]! font-semibold wrap-break-word text-heading">
            {taka(status.availableNow)}
          </dd>
        </div>
        <div className="grid grid-cols-3 gap-2">
          {TILES.map(([key, colour]) => (
            <div key={key} className="min-w-0 rounded-xl bg-inset p-2.5">
              <dt className={label}>{t.status[key]}</dt>
              <dd
                className={cn('m-0 text-[15px] leading-5! font-semibold wrap-break-word', colour)}
              >
                {taka(status[key])}
              </dd>
            </div>
          ))}
        </div>
        <div className={cn(label, 'flex justify-between gap-3')}>
          <dt>{t.status.plannedLeft}</dt>
          <dd className="m-0 min-w-0 wrap-break-word">{taka(status.plannedLeft)}</dd>
        </div>
      </dl>
      <div className={cn(label, 'mt-3 flex flex-col gap-1.5')}>
        <p className="leading-[18px]!">{t.status.goal(taka(savingGoal))}</p>
        {savingGoal > 0 && (
          <div aria-hidden="true" className="h-2 overflow-hidden rounded bg-muted">
            <div
              data-slot="goal-bar"
              className="h-2 rounded bg-savings"
              style={{ width: `${progress}%` }}
            />
          </div>
        )}
        {shortfall > 0 && <p className="leading-[18px]!">{t.status.behindGoal(taka(shortfall))}</p>}
      </div>
    </section>
  );
}
