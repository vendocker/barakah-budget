'use client';

import { type CloseEntry, nextMonthToClose, type Sector } from '@barakah/shared';
import { Button } from '@barakah/ui/components/ui/button';
import { Sheet } from '@barakah/ui/components/ui/sheet';
import { useI18n } from '@barakah/ui/i18n/client';
import { type RefObject, useEffect, useId, useRef, useState } from 'react';
import type { EntryResult } from '../../lib/expense-actions';
import { getClosedMonths, getMonths, getSaved, getSectors } from '../../lib/month-close';
import { closeMonth } from '../../lib/savings-actions';
import { MonthCloseDialog } from './month-close-dialog';

/**
 * Asks a writer to close each month that has ended, the earliest first. "Later" lasts while this
 * stays on the page. It loads no more than it needs: nothing for a viewer, and the sectors and the
 * amount only once a month is due.
 */
export function MonthCloseGate({
  ledgerId,
  currentMonth,
  canWrite,
}: {
  ledgerId: string;
  currentMonth: string;
  canWrite: boolean;
}) {
  const [opened, setOpened] = useState<{ months: string[]; closed: string[] }>();
  /** Put off, or closed here. */
  const [done, setDone] = useState<string[]>([]);
  const [allocation, setAllocation] = useState<{
    month: string;
    savedMinor: number;
    sectors: Sector[];
  }>();
  const [closedBefore, setClosedBefore] = useState<string>();

  /** The newest question asked: an older answer that comes later is dropped. */
  const asked = useRef(0);
  const sending = useRef(false);

  const due =
    canWrite && opened
      ? nextMonthToClose(opened.months, currentMonth, new Set([...opened.closed, ...done]))
      : null;

  // Both load again whenever they come back to the window: an earlier try may have failed, or
  // someone else in the household may have changed the ledger.
  useEffect(() => {
    if (!canWrite || due) return;
    const load = async () => {
      const question = ++asked.current;
      const [months, closed] = await Promise.all([getMonths(ledgerId), getClosedMonths(ledgerId)]);
      if (question === asked.current && months && closed) setOpened({ months, closed });
    };
    if (!opened) void load();
    return onReturn(load, asked);
  }, [ledgerId, canWrite, due, opened]);

  useEffect(() => {
    if (!due) return;
    const load = async () => {
      // What they confirmed is on its way: the dialog stays as it is.
      if (sending.current) return;
      const question = ++asked.current;
      const [savedMinor, sectors] = await Promise.all([
        getSaved(ledgerId, due),
        getSectors(ledgerId),
      ]);
      if (question !== asked.current || savedMinor === null || !sectors?.length) return;
      setAllocation({ month: due, savedMinor, sectors });
    };
    void load();
    return onReturn(load, asked);
  }, [ledgerId, due]);

  if (closedBefore) {
    return <AlreadyClosed month={closedBefore} onClose={() => setClosedBefore(undefined)} />;
  }
  if (!due || allocation?.month !== due) return null;

  const finish = () => setDone((now) => [...now, due]);

  async function submit(month: string, entries: CloseEntry[]): Promise<EntryResult> {
    sending.current = true;
    asked.current++;
    const result = await closeMonth(ledgerId, month, entries).finally(() => {
      sending.current = false;
    });
    // By the partner, or by them: the answer to an earlier try may have been lost.
    const before = result.code === 'month_already_closed';
    if (before) setClosedBefore(month);
    if (result.ok || before) {
      finish();
      return { ok: true };
    }
    if (result.code === 'sector_not_in_ledger') {
      const sectors = await getSectors(ledgerId);
      if (sectors?.length) setAllocation((now) => now && { ...now, sectors });
    }
    return result;
  }

  return (
    <MonthCloseDialog
      // Between something and nothing saved it is another question: start it afresh.
      key={`${due}:${allocation.savedMinor > 0}`}
      month={due}
      savedMinor={allocation.savedMinor}
      sectors={allocation.sectors}
      onSubmit={(entries) => submit(due, entries)}
      onLater={finish}
    />
  );
}

/** Runs `load` each time the window gets the focus. The clean-up drops what is still loading. */
function onReturn(load: () => Promise<void>, asked: RefObject<number>) {
  const run = () => void load();
  window.addEventListener('focus', run);
  return () => {
    asked.current++;
    window.removeEventListener('focus', run);
  };
}

function AlreadyClosed({ month, onClose }: { month: string; onClose: () => void }) {
  const { t, fmt } = useI18n();
  const id = useId();
  return (
    <Sheet key="closed" labelledBy={`${id}-title`} describedBy={`${id}-body`} onClose={onClose}>
      <h2 id={`${id}-title`} className="font-sans text-xl font-semibold text-heading">
        {t.savings.close.alreadyTitle(fmt.month(month))}
      </h2>
      <p id={`${id}-body`} className="text-[15px] text-muted-foreground">
        {t.savings.close.alreadyBody}
      </p>
      <Button onClick={onClose}>{t.savings.close.ok}</Button>
    </Sheet>
  );
}
