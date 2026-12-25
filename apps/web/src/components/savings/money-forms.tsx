'use client';

import {
  ENTRY_NOTE_MAX,
  formatTaka,
  parseAmount,
  type Sector,
  SECTOR_NAME_MAX,
} from '@barakah/shared';
import { Input } from '@barakah/ui/components/ui/input';
import { useI18n } from '@barakah/ui/i18n/client';
import { useState } from 'react';
import { addCustomSector, moveMoney, withdrawMoney } from '../../lib/savings-actions';
import { useEntrySave } from '../expenses/use-entry-save';
import { AmountInput } from '../ledger/amount-input';
import { useSave } from '../ledger/use-save';
import { Field, FormSheet, SectorSelect } from './parts';

interface MoneyProps {
  ledgerId: string;
  month: string;
  sectors: Sector[];
  onClose: () => void;
}

/** An amount to take out of a sector: what was typed, and why it cannot be. */
function useAmount() {
  const { t, locale } = useI18n();
  const [text, setText] = useState('');
  function read(from: Sector): { amountMinor: number } | { problem: string } {
    const parsed = parseAmount(text);
    if (!parsed.ok) return { problem: t.savings.invalidAmount };
    if (parsed.value === 0) return { problem: t.savings.zeroAmount };
    if (parsed.value > from.balanceMinor) {
      return { problem: t.savings.overBalance(formatTaka(from.balanceMinor, locale)) };
    }
    return { amountMinor: parsed.value };
  }
  return { text, setText, read };
}

/** Records money taken out of a sector, with an optional note. */
export function WithdrawForm({ ledgerId, month, sectors, onClose }: MoneyProps) {
  const { t } = useI18n();
  const [sectorId, setSectorId] = useState(sectors[0]?.id);
  const [note, setNote] = useState('');
  const [problem, setProblem] = useState<string>();
  const amount = useAmount();
  const { entryId, busy, error, save } = useEntrySave(t.savings.saveFailed);
  // The chosen one may be gone; the list then shows the first.
  const sector = sectors.find((s) => s.id === sectorId) ?? sectors[0];

  function submit() {
    if (!sector) return setProblem(t.savings.saveFailed);
    const read = amount.read(sector);
    if ('problem' in read) return setProblem(read.problem);
    setProblem(undefined);
    const body = {
      id: entryId,
      sectorId: sector.id,
      month,
      ...read,
      note: note.trim() || undefined,
    };
    save(() => withdrawMoney(ledgerId, body), onClose);
  }

  return (
    <FormSheet
      title={t.savings.withdrawTitle}
      submitLabel={t.savings.withdrawButton}
      error={problem ?? error}
      busy={busy}
      onSubmit={submit}
      onClose={onClose}
    >
      <SectorSelect
        label={t.savings.sectorField}
        sectors={sectors}
        value={sector?.id}
        onChange={setSectorId}
      />
      <Field label={t.savings.amountField}>
        {(id) => (
          <AmountInput id={id} readOnly={busy} value={amount.text} onValueChange={amount.setText} />
        )}
      </Field>
      <Field label={t.savings.noteField}>
        {(id) => (
          <Input
            id={id}
            autoComplete="off"
            readOnly={busy}
            maxLength={ENTRY_NOTE_MAX}
            placeholder={t.savings.notePlaceholder}
            value={note}
            onChange={(e) => setNote(e.target.value)}
          />
        )}
      </Field>
    </FormSheet>
  );
}

/** Moves recorded money from one sector to another, e.g. out of the unallocated one. */
export function MoveForm({ ledgerId, month, sectors, onClose }: MoneyProps) {
  const { t } = useI18n();
  const [fromId, setFromId] = useState(
    () => (sectors.find((s) => s.kind === 'unallocated') ?? sectors[0])?.id,
  );
  const [toId, setToId] = useState(() => sectors.find((s) => s.id !== fromId)?.id);
  const [problem, setProblem] = useState<string>();
  const amount = useAmount();
  const { entryId, pairId, busy, error, save } = useEntrySave(t.savings.saveFailed);
  // A chosen one may be gone; its list then shows the first.
  const from = sectors.find((s) => s.id === fromId) ?? sectors[0];
  const to = sectors.find((s) => s.id === toId) ?? sectors[0];

  function submit() {
    if (!from || !to || from === to) return setProblem(t.savings.sameSector);
    const read = amount.read(from);
    if ('problem' in read) return setProblem(read.problem);
    setProblem(undefined);
    const body = {
      outId: entryId,
      inId: pairId,
      fromId: from.id,
      toId: to.id,
      month,
      ...read,
    };
    save(() => moveMoney(ledgerId, body), onClose);
  }

  return (
    <FormSheet
      title={t.savings.moveTitle}
      submitLabel={t.savings.moveButton}
      error={problem ?? error}
      busy={busy}
      onSubmit={submit}
      onClose={onClose}
    >
      <SectorSelect
        label={t.savings.fromField}
        sectors={sectors}
        value={from?.id}
        onChange={setFromId}
      />
      <SectorSelect label={t.savings.toField} sectors={sectors} value={to?.id} onChange={setToId} />
      <Field label={t.savings.amountField}>
        {(id) => (
          <AmountInput id={id} readOnly={busy} value={amount.text} onValueChange={amount.setText} />
        )}
      </Field>
    </FormSheet>
  );
}

/** A sector of their own, outside the split until they give it a share. */
export function AddSectorForm({ ledgerId, onClose }: Pick<MoneyProps, 'ledgerId' | 'onClose'>) {
  const { t } = useI18n();
  const [name, setName] = useState('');
  const [noName, setNoName] = useState(false);
  const { busy, failed, denied, save } = useSave();

  function submit() {
    const trimmed = name.trim();
    setNoName(!trimmed);
    if (trimmed) save(() => addCustomSector(ledgerId, trimmed), onClose);
  }

  return (
    <FormSheet
      title={t.savings.addTitle}
      submitLabel={t.savings.addButton}
      error={
        noName
          ? t.savings.needName
          : failed
            ? denied
              ? t.errors.noLongerAllowed
              : t.savings.saveFailed
            : undefined
      }
      busy={busy}
      onSubmit={submit}
      onClose={onClose}
    >
      <Field label={t.savings.nameField}>
        {(id) => (
          <Input
            id={id}
            autoComplete="off"
            readOnly={busy}
            maxLength={SECTOR_NAME_MAX}
            value={name}
            onChange={(e) => setName(e.target.value)}
          />
        )}
      </Field>
    </FormSheet>
  );
}
