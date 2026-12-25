'use client';

import { useId } from 'react';
import { useI18n } from '../../i18n/client';
import { Button } from './button';
import { Sheet } from './sheet';

/**
 * Asks before something is done.
 * Render it to open it; unmount it in `onConfirm`/`onCancel` to close it. Escape cancels.
 */
export function ConfirmDialog({
  title,
  body,
  confirmLabel,
  busy,
  locked,
  onConfirm,
  onCancel,
}: {
  title: string;
  body: string;
  confirmLabel: string;
  busy?: boolean;
  /** It is under way: too late to call it off. */
  locked?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  const { t } = useI18n();
  const titleId = useId();
  const bodyId = useId();
  const cancel = () => !locked && onCancel();

  return (
    <Sheet role="alertdialog" labelledBy={titleId} describedBy={bodyId} onClose={cancel}>
      <div>
        <h2 id={titleId} className="font-sans text-xl font-semibold text-heading">
          {title}
        </h2>
        <p id={bodyId} className="mt-1 text-[15px] text-muted-foreground">
          {body}
        </p>
      </div>
      <div className="grid grid-cols-2 gap-2.5">
        <Button
          variant="outline"
          // Not `disabled`: the focus may be on it.
          aria-disabled={locked || undefined}
          className="aria-disabled:opacity-50"
          onClick={cancel}
        >
          {t.common.cancel}
        </Button>
        <Button onClick={onConfirm} disabled={busy}>
          {confirmLabel}
        </Button>
      </div>
    </Sheet>
  );
}
