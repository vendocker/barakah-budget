'use client';

import { useId } from 'react';
import { useI18n } from '../../i18n/client';
import { Button } from './button';

/** Asks before something is done. A bottom sheet on phones, a centred card from 640px. */
export function ConfirmDialog({
  title,
  body,
  confirmLabel,
  busy,
  onConfirm,
  onCancel,
}: {
  title: string;
  body: string;
  confirmLabel: string;
  busy?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  const { t } = useI18n();
  const titleId = useId();
  const bodyId = useId();
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/60 sm:items-center sm:p-4">
      <div
        role="alertdialog"
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby={bodyId}
        className="flex max-h-full w-full flex-col gap-4.5 overflow-y-auto rounded-t-3xl border-t border-border-strong bg-card px-5 pt-2.5 pb-7 sm:max-w-sm sm:rounded-3xl sm:border sm:pt-6 sm:pb-6"
      >
        <div
          aria-hidden="true"
          className="h-1 w-10 shrink-0 self-center rounded-full bg-border-strong sm:hidden"
        />
        <div>
          <h2 id={titleId} className="font-sans text-xl font-semibold text-heading">
            {title}
          </h2>
          <p id={bodyId} className="mt-1 text-[15px] text-muted-foreground">
            {body}
          </p>
        </div>
        <div className="grid grid-cols-2 gap-2.5">
          <Button variant="outline" onClick={onCancel}>
            {t.common.cancel}
          </Button>
          <Button onClick={onConfirm} disabled={busy}>
            {confirmLabel}
          </Button>
        </div>
      </div>
    </div>
  );
}
