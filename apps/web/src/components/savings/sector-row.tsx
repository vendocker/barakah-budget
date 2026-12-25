'use client';

import {
  emergencyTarget,
  formatTaka,
  parseAmount,
  SAVINGS_SOURCES,
  type Sector,
  SECTOR_NAME_MAX,
  type SectorKind,
} from '@barakah/shared';
import { Button } from '@barakah/ui/components/ui/button';
import { ConfirmDialog } from '@barakah/ui/components/ui/confirm-dialog';
import { Input } from '@barakah/ui/components/ui/input';
import { useI18n } from '@barakah/ui/i18n/client';
import { cn } from '@barakah/ui/lib/utils';
import {
  Box,
  Heart,
  type LucideIcon,
  Pencil,
  Shield,
  Target,
  TrendingUp,
  Users,
  Wallet,
} from 'lucide-react';
import { type FormEvent, useState } from 'react';
import { formatPercent } from '../../lib/format-percent';
import type { SaveResult } from '../../lib/ledger-change';
import { deleteSector, updateSector } from '../../lib/savings-actions';
import { sectorDisplayName } from '../../lib/sector-name';
import { FormError } from '../auth/parts';
import { AmountInput, amountText } from '../ledger/amount-input';
import { useForm } from '../ledger/use-focus';
import { useSave } from '../ledger/use-save';
import { control } from '../shell/styles';
import { Field } from './parts';

/** From Savings.html; the goal has the icon of the plan tab. */
const ICONS: Record<SectorKind, [LucideIcon, string]> = {
  emergency: [Shield, 'bg-primary/12 text-primary'],
  sadaqah: [Heart, 'bg-spending/12 text-spending'],
  investment: [TrendingUp, 'bg-savings/14 text-savings'],
  goal: [Target, 'bg-savings/14 text-savings'],
  family: [Users, 'bg-muted text-foreground'],
  custom: [Wallet, 'bg-muted text-foreground'],
  unallocated: [Box, 'bg-inset text-muted-foreground'],
};

/** One sector with its balance, target and share; its name and target can be changed in place. */
export function SectorRow({
  ledgerId,
  sector,
  averageMinor,
  canWrite,
}: {
  ledgerId: string;
  sector: Sector;
  averageMinor: number | null;
  canWrite: boolean;
}) {
  const { t, locale } = useI18n();
  const { open, button, show, close } = useForm();
  const name = sectorDisplayName(sector, t);
  const [Icon, colours] = ICONS[sector.kind];
  const { targetMinor, balanceMinor } = sector;
  const progress = targetMinor
    ? Math.round(Math.min(100, Math.max(0, (balanceMinor / targetMinor) * 100)))
    : null;

  return (
    <li className="border-0 border-t border-solid border-border px-3.5 py-3 text-[15px]">
      {open ? (
        <EditSector ledgerId={ledgerId} sector={sector} onClose={close} />
      ) : (
        <div className="flex items-center gap-3">
          <div
            aria-hidden="true"
            className={cn('flex size-10 shrink-0 items-center justify-center rounded-xl', colours)}
          >
            <Icon className="size-5" />
          </div>
          <div className="flex min-w-0 flex-1 flex-col">
            <div className="flex justify-between gap-3 leading-[22px]!">
              <span className="min-w-0 wrap-break-word">{name}</span>
              <b className="min-w-0 text-end font-semibold wrap-break-word">
                {formatTaka(balanceMinor, locale)}
              </b>
            </div>
            {progress !== null && (
              <div
                role="progressbar"
                aria-label={name}
                aria-valuemin={0}
                aria-valuemax={100}
                aria-valuenow={progress}
                className="my-1.5 h-1.5 overflow-hidden rounded-[3px] bg-muted"
              >
                <div
                  className="h-full rounded-[3px] bg-primary"
                  style={{ width: `${progress}%` }}
                />
              </div>
            )}
            <div className="text-[13px] wrap-break-word text-muted-foreground [&_p]:leading-[18px]!">
              {progress !== null && (
                <p>
                  {t.savings.target(formatTaka(targetMinor ?? 0, locale))} ·{' '}
                  {t.savings.progress(formatPercent(progress, locale))}
                </p>
              )}
              <Split sector={sector} />
              {sector.kind === 'emergency' && !!averageMinor && (
                <EmergencyRange averageMinor={averageMinor} />
              )}
            </div>
          </div>
          {canWrite && sector.kind !== 'unallocated' && (
            <button
              ref={button}
              type="button"
              data-slot="button"
              aria-label={t.savings.edit(name)}
              onClick={show}
              className={cn(
                control,
                '-my-1 -me-2 flex size-11 shrink-0 items-center justify-center rounded-lg text-muted-foreground',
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

function Split({ sector: { kind, splitPercent, splitAmountMinor } }: { sector: Sector }) {
  const { t, locale } = useI18n();
  if (kind === 'unallocated') return <p>{t.savings.unallocatedNote}</p>;
  if (splitAmountMinor !== null) {
    return <p>{t.savings.splitFixed(formatTaka(splitAmountMinor, locale))}</p>;
  }
  if (splitPercent === null) return <p>{t.savings.noSplit}</p>;
  return <p>{t.savings.split(formatPercent(splitPercent, locale), t.savings.suggestionLabel)}</p>;
}

/** How much an emergency fund usually is, and where that comes from. A suggestion only. */
function EmergencyRange({ averageMinor }: { averageMinor: number }) {
  const { t, locale } = useI18n();
  const [showSource, setShowSource] = useState(false);
  const { min, max } = emergencyTarget(averageMinor);
  const { citation, url } = SAVINGS_SOURCES.emergencyFund;
  return (
    <>
      <p className="mt-1">
        {t.savings.emergencyHint(formatTaka(min, locale), formatTaka(max, locale))}
      </p>
      <button
        type="button"
        data-slot="button"
        aria-expanded={showSource}
        onClick={() => setShowSource(!showSource)}
        className={cn(control, 'flex min-h-11 items-center px-0 text-start text-primary underline')}
      >
        {t.savings.emergencySource}
      </button>
      {showSource && (
        <div className="flex flex-col gap-1">
          <p>{t.savings.source.emergencyFund}</p>
          <p lang="en">{citation}</p>
          <a
            href={url}
            target="_blank"
            rel="noreferrer"
            data-slot="button"
            className={cn(control, 'flex min-h-11 items-center break-all text-primary underline')}
          >
            {url}
          </a>
        </div>
      )}
    </>
  );
}

function EditSector({
  ledgerId,
  sector,
  onClose,
}: {
  ledgerId: string;
  sector: Sector;
  onClose: () => void;
}) {
  const { t } = useI18n();
  /** What the form started with: `sector` may change under it. */
  const [saved] = useState({
    name: sectorDisplayName(sector, t),
    target: sector.targetMinor ? amountText(sector.targetMinor) : '',
  });
  const [name, setName] = useState(saved.name);
  const [target, setTarget] = useState(saved.target);
  const [problem, setProblem] = useState<string>();
  const [deleting, setDeleting] = useState(false);
  const { busy, failed, denied, save } = useSave();
  const hasMoney = sector.balanceMinor !== 0;

  function submit(e: FormEvent) {
    e.preventDefault();
    if (busy) return;
    const trimmed = name.trim();
    if (!trimmed) return setProblem(t.savings.needName);
    const parsed = target.trim() ? parseAmount(target) : { ok: true as const, value: 0 };
    if (!parsed.ok) return setProblem(t.savings.invalidAmount);
    setProblem(undefined);
    // Only what was changed: an untouched default name keeps following the language.
    const changes = {
      ...(trimmed !== saved.name && { name: trimmed }),
      ...(target !== saved.target && { targetMinor: parsed.value || null }),
    };
    if (Object.keys(changes).length === 0) return onClose();
    save(() => updateSector(ledgerId, sector.id, changes), onClose);
  }

  function remove() {
    save(async () => {
      const result = await deleteSector(ledgerId, sector.id).catch((): SaveResult => ({
        ok: false,
      }));
      setDeleting(false);
      return result;
    });
  }

  const error =
    problem ?? (failed ? (denied ? t.errors.noLongerAllowed : t.savings.saveFailed) : undefined);
  return (
    <>
      <form
        noValidate
        onSubmit={submit}
        onKeyDown={(e) => e.key === 'Escape' && !busy && onClose()}
        className="flex flex-col gap-4"
      >
        <Field label={t.savings.nameField}>
          {(id) => (
            <Input
              id={id}
              // The form opens where the button to it was; go on from there.
              autoFocus
              autoComplete="off"
              readOnly={busy}
              maxLength={SECTOR_NAME_MAX}
              value={name}
              onChange={(e) => setName(e.target.value)}
            />
          )}
        </Field>
        <Field label={t.savings.targetField}>
          {(id) => <AmountInput id={id} readOnly={busy} value={target} onValueChange={setTarget} />}
        </Field>
        {error && <FormError>{error}</FormError>}
        <div className="grid grid-cols-2 gap-2.5">
          <Button
            variant="outline"
            aria-disabled={busy}
            className="aria-disabled:opacity-50"
            onClick={() => !busy && onClose()}
          >
            {t.common.cancel}
          </Button>
          {/* Not `disabled`: the button just pressed would lose the focus. */}
          <Button type="submit" aria-disabled={busy} className="aria-disabled:opacity-50">
            {t.savings.save}
          </Button>
        </div>
        <Button
          variant="outline"
          disabled={hasMoney}
          aria-disabled={busy}
          className="min-h-12 border-spending/40 text-[15px] text-spending aria-disabled:opacity-50"
          onClick={() => !busy && setDeleting(true)}
        >
          {t.savings.delete}
        </Button>
        {hasMoney && (
          <p className="text-[13px] leading-[18px]! text-muted-foreground">
            {t.savings.deleteBlocked}
          </p>
        )}
      </form>
      {deleting && (
        <ConfirmDialog
          title={t.savings.deleteTitle}
          body={t.savings.deleteBody(saved.name)}
          confirmLabel={t.savings.delete}
          busy={busy}
          onConfirm={remove}
          onCancel={() => !busy && setDeleting(false)}
        />
      )}
    </>
  );
}
