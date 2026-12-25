'use client';

import { SAVINGS_SOURCES, type Sector, type SectorSplitsRequest } from '@barakah/shared';
import { Button } from '@barakah/ui/components/ui/button';
import { ConfirmDialog } from '@barakah/ui/components/ui/confirm-dialog';
import { Sheet } from '@barakah/ui/components/ui/sheet';
import { useI18n } from '@barakah/ui/i18n/client';
import { cn } from '@barakah/ui/lib/utils';
import { useId, useState } from 'react';
import type { SaveResult } from '../../lib/ledger-change';
import { addFamilySector, setSplits } from '../../lib/savings-actions';
import { FormError } from '../auth/parts';
import { useSave } from '../ledger/use-save';
import { control } from '../shell/styles';

/**
 * Makes the split one third sadaqah, one third family and one third investment; every other sector
 * gets 0. The family sector is found by its kind, whatever it is called, or added.
 */
export async function applySunnah(
  sectors: Sector[],
  api: {
    addFamily: () => Promise<string | null>;
    setSplits: (splits: SectorSplitsRequest) => Promise<SaveResult>;
  },
): Promise<SaveResult> {
  const hasFamily = sectors.some((s) => s.kind === 'family');
  const added = hasFamily ? null : await api.addFamily();
  if (!hasFamily && added === null) return { ok: false };
  const thirds: Partial<Record<Sector['kind'], number>> = {
    family: 33.33,
    sadaqah: 33.33,
    investment: 33.34,
  };
  const splits = sectors
    .filter((s) => s.kind !== 'unallocated')
    .map((s) => ({ sectorId: s.id, percent: thirds[s.kind] ?? 0, amountMinor: null }));
  if (added !== null) splits.push({ sectorId: added, percent: 33.33, amountMinor: null });
  return api.setSplits(splits);
}

/**
 * The one-third model (Sahih Muslim 2984), shown as an ideal. Applying it rewrites the split, so it
 * happens only after a confirmation; showing it changes nothing.
 */
export function SunnahTemplate({
  ledgerId,
  sectors,
  canWrite,
  onClose,
}: {
  ledgerId: string;
  sectors: Sector[];
  canWrite: boolean;
  onClose: () => void;
}) {
  const { t } = useI18n();
  const id = useId();
  const [confirming, setConfirming] = useState(false);
  const { busy, failed, denied, save } = useSave();
  const { citation, url } = SAVINGS_SOURCES.sunnahThird;

  const apply = () =>
    save(async () => {
      const result = await applySunnah(sectors, {
        addFamily: () => addFamilySector(ledgerId),
        setSplits: (splits) => setSplits(ledgerId, splits),
      }).catch((): SaveResult => ({ ok: false }));
      if (!result.ok) setConfirming(false);
      return result;
    }, onClose);

  if (confirming) {
    return (
      <ConfirmDialog
        title={t.savings.sunnah.applyTitle}
        body={t.savings.sunnah.applyBody}
        confirmLabel={t.savings.sunnah.applyConfirm}
        busy={busy}
        onConfirm={apply}
        onCancel={() => !busy && setConfirming(false)}
      />
    );
  }
  return (
    // The other sheet is a different one: a key makes React close this and open that.
    <Sheet key="template" labelledBy={`${id}-title`} onClose={onClose}>
      <h2 id={`${id}-title`} className="font-sans text-xl font-semibold text-heading">
        {t.savings.sunnah.title}
      </h2>
      <p className="text-[15px]">{t.savings.sunnah.body(t.savings.suggestionLabel)}</p>
      <div className="flex flex-col gap-2 rounded-[14px] border border-solid border-border p-3.5 text-sm leading-relaxed text-muted-foreground">
        <p>{t.savings.source.sunnahThird}</p>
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
      {failed && <FormError>{denied ? t.errors.noLongerAllowed : t.savings.saveFailed}</FormError>}
      <div className="flex flex-col gap-2.5">
        {canWrite && <Button onClick={() => setConfirming(true)}>{t.savings.sunnah.apply}</Button>}
        <Button variant="outline" onClick={onClose}>
          {t.savings.sunnah.close}
        </Button>
      </div>
    </Sheet>
  );
}
