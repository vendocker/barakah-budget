'use client';

import { type ReactNode, useLayoutEffect, useRef } from 'react';

/**
 * A sheet from the bottom on phones, a centred card from 640px. Render it to open it; unmount it to
 * close it. Escape calls `onClose`: it stays open until its owner unmounts it.
 */
export function Sheet({
  role = 'dialog',
  labelledBy,
  describedBy,
  onClose,
  children,
}: {
  role?: 'dialog' | 'alertdialog';
  /** The id of its title. */
  labelledBy: string;
  describedBy?: string;
  onClose: () => void;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);

  // The browser's own modal: focus moves in, stays inside, and returns on close().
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
      role={role}
      aria-modal="true"
      aria-labelledby={labelledBy}
      aria-describedby={describedBy}
      // Escape closes the dialog natively. Reopen it and let the parent decide: unmounting closes
      // it. Already open here means React's development remount.
      onClose={(e) => {
        if (e.currentTarget.open) return;
        e.currentTarget.showModal();
        onClose();
      }}
      className="fixed inset-0 m-0 h-full max-h-none w-full max-w-none items-end justify-center border-0 bg-black/60 p-0 font-sans text-foreground backdrop:bg-transparent open:flex sm:items-center sm:p-4"
    >
      <div className="flex max-h-full w-full flex-col gap-4.5 overflow-y-auto rounded-t-3xl border-0 border-t border-solid border-border-strong bg-card px-5 pt-2.5 pb-7 sm:max-w-sm sm:rounded-3xl sm:border sm:pt-6 sm:pb-6">
        <div
          aria-hidden="true"
          className="h-1 w-10 shrink-0 self-center rounded-full bg-border-strong sm:hidden"
        />
        {children}
      </div>
    </dialog>
  );
}
