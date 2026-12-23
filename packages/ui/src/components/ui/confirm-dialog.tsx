'use client';

import { useId, useLayoutEffect, useRef } from 'react';
import { useI18n } from '../../i18n/client';
import { Button } from './button';

/**
 * Asks before something is done. A bottom sheet on phones, a centred card from 640px.
 * Render it to open it; unmount it in `onConfirm`/`onCancel` to close it. Escape cancels.
 */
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
  const ref = useRef<HTMLDialogElement>(null);

  // The browser's own modal: focus starts on Cancel, stays inside, and returns on close().
  // A layout effect, because focus can only return while the dialog is still in the page.
  useLayoutEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    const overflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    dialog.showModal();
    return () => {
      dialog.close();
      document.body.style.overflow = overflow;
    };
  }, []);

  return (
    <dialog
      ref={ref}
      role="alertdialog"
      aria-labelledby={titleId}
      aria-describedby={bodyId}
      // Escape closes the dialog natively. Reopen it and let the parent decide: unmounting closes
      // it. Already open here means React's development remount.
      onClose={(e) => {
        if (e.currentTarget.open) return;
        e.currentTarget.showModal();
        onCancel();
      }}
      className="fixed inset-0 m-0 h-full max-h-none w-full max-w-none items-end justify-center border-0 bg-black/60 p-0 backdrop:bg-transparent open:flex sm:items-center sm:p-4"
    >
      <div className="flex max-h-full w-full flex-col gap-4.5 overflow-y-auto rounded-t-3xl border-t border-border-strong bg-card px-5 pt-2.5 pb-7 sm:max-w-sm sm:rounded-3xl sm:border sm:pt-6 sm:pb-6">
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
    </dialog>
  );
}
