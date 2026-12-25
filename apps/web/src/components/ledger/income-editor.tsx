'use client';

import { formatTaka, type IncomeLine, type MonthView } from '@barakah/shared';
import { useI18n } from '@barakah/ui/i18n/client';
import { cn } from '@barakah/ui/lib/utils';
import { BookOpen, Briefcase, Pencil, Plus } from 'lucide-react';
import { addIncomeLine, deleteIncomeLine, updateIncomeLine } from '../../lib/income-actions';
import { control } from '../shell/styles';
import { IncomeForm } from './income-form';
import { SavingGoal } from './saving-goal';
import { useForm, useListHeading } from './use-focus';

interface EditorProps {
  ledgerId: string;
  view: MonthView;
  canWrite: boolean;
}

/**
 * The income tab (Income.html). Unsaved drafts belong to one ledger and month: switching either
 * starts afresh.
 */
export function IncomeEditor(props: EditorProps) {
  return <Editor key={`${props.ledgerId}:${props.view.month}`} {...props} />;
}

function Editor({ ledgerId, view, canWrite }: EditorProps) {
  const { t } = useI18n();
  const lines = view.incomeLines;
  const heading = useListHeading(lines.length);

  return (
    <>
      <h1
        ref={heading}
        tabIndex={-1}
        className="font-sans text-lg leading-6! font-semibold outline-none"
      >
        {t.income.title}
      </h1>
      {lines.length === 0 ? (
        <p className="text-sm text-muted-foreground">{t.income.empty}</p>
      ) : (
        <ul className="m-0 list-none overflow-hidden rounded-2xl border border-solid border-border bg-card p-0">
          {lines.map((line) => (
            <LineRow key={line.id} ledgerId={ledgerId} line={line} canWrite={canWrite} />
          ))}
        </ul>
      )}
      {canWrite && <AddLine ledgerId={ledgerId} month={view.month} />}
      <SavingGoal ledgerId={ledgerId} view={view} canWrite={canWrite} />
    </>
  );
}

function LineRow({
  ledgerId,
  line,
  canWrite,
}: {
  ledgerId: string;
  line: IncomeLine;
  canWrite: boolean;
}) {
  const { t, locale } = useI18n();
  const { open, button, show, close } = useForm();
  const exact = line.kind === 'exact';
  const Icon = exact ? Briefcase : BookOpen;

  return (
    <li className="border-0 border-t border-solid border-border first:border-t-0">
      {open ? (
        <IncomeForm
          line={line}
          submitLabel={t.income.save}
          onSubmit={(_, changes) => updateIncomeLine(ledgerId, line.id, changes)}
          onDelete={() => deleteIncomeLine(ledgerId, line.id)}
          onClose={close}
        />
      ) : (
        <div className="flex items-center gap-3 px-3.5 py-3 text-[15px]">
          <div
            aria-hidden="true"
            className={cn(
              'flex size-10 shrink-0 items-center justify-center rounded-xl',
              exact ? 'bg-primary/12 text-primary' : 'bg-savings/14 text-savings',
            )}
          >
            <Icon className="size-5" />
          </div>
          <div className="min-w-0 flex-1">
            <p className="leading-[22px]! wrap-break-word">{line.label}</p>
            <span className="inline-block rounded-[10px] bg-muted px-2 py-0.5 text-xs leading-4! text-muted-foreground">
              {t.income[line.kind]}
            </span>
          </div>
          <b className="min-w-0 font-semibold wrap-break-word">
            {formatTaka(line.amountMinor, locale)}
          </b>
          {canWrite && (
            <button
              ref={button}
              type="button"
              data-slot="button"
              aria-label={t.income.edit(line.label)}
              onClick={show}
              className={cn(
                control,
                'flex size-11 shrink-0 items-center justify-center rounded-lg text-muted-foreground',
              )}
            >
              <Pencil aria-hidden="true" className="size-5" />
            </button>
          )}
        </div>
      )}
    </li>
  );
}

function AddLine({ ledgerId, month }: { ledgerId: string; month: string }) {
  const { t } = useI18n();
  const { open, button, show, close } = useForm();
  if (open) {
    return (
      <div className="rounded-2xl border border-solid border-border bg-card">
        <IncomeForm
          submitLabel={t.income.add}
          onSubmit={(draft) => addIncomeLine(ledgerId, { month, ...draft })}
          onClose={close}
        />
      </div>
    );
  }
  return (
    <button
      ref={button}
      type="button"
      data-slot="button"
      onClick={show}
      className={cn(
        control,
        'flex min-h-13 items-center justify-center gap-2 rounded-lg border border-dashed border-border-strong text-[15px] font-semibold text-primary',
      )}
    >
      <Plus aria-hidden="true" className="size-5" />
      {t.income.add}
    </button>
  );
}
