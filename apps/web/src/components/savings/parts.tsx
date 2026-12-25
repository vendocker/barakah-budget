'use client';

import type { Sector } from '@barakah/shared';
import { Button } from '@barakah/ui/components/ui/button';
import { Sheet } from '@barakah/ui/components/ui/sheet';
import { useI18n } from '@barakah/ui/i18n/client';
import { cn } from '@barakah/ui/lib/utils';
import { type FormEvent, type ReactNode, type SelectHTMLAttributes, useId } from 'react';
import { sectorDisplayName } from '../../lib/sector-name';
import { FormError } from '../auth/parts';

/** A native select that looks like the text fields. */
export function Select({ className, ...props }: SelectHTMLAttributes<HTMLSelectElement>) {
  return (
    <select
      data-slot="input"
      className={cn(
        'min-h-13 w-full min-w-0 rounded-lg border border-border-strong bg-background px-3 text-base text-foreground focus-visible:outline-2 focus-visible:outline-primary',
        className,
      )}
      {...props}
    />
  );
}

export function SectorSelect({
  label,
  sectors,
  value,
  onChange,
}: {
  label: string;
  sectors: Sector[];
  /** Undefined when the chosen one is gone: they choose again, so that no money goes elsewhere. */
  value: string | undefined;
  onChange: (id: string) => void;
}) {
  const { t } = useI18n();
  return (
    <Field label={label}>
      {(id) => (
        <Select id={id} value={value ?? ''} onChange={(e) => onChange(e.target.value)}>
          {value === undefined && <option value="" disabled hidden />}
          {sectors.map((s) => (
            <option key={s.id} value={s.id}>
              {sectorDisplayName(s, t)}
            </option>
          ))}
        </Select>
      )}
    </Field>
  );
}

/** A field under its label. */
export function Field({ label, children }: { label: string; children: (id: string) => ReactNode }) {
  const id = useId();
  return (
    <div className="flex min-w-0 flex-col gap-2">
      <label htmlFor={id} className="text-sm font-medium">
        {label}
      </label>
      {children(id)}
    </div>
  );
}

/** A form in a sheet, with what went wrong above its two buttons. */
export function FormSheet({
  title,
  describedBy,
  submitLabel,
  cancelLabel,
  error,
  busy,
  blocked,
  onSubmit,
  onClose,
  children,
}: {
  title: string;
  /** The id of the text to read out after the title. */
  describedBy?: string;
  submitLabel: string;
  cancelLabel?: string;
  error?: string;
  busy: boolean;
  /** What was typed cannot be sent. */
  blocked?: boolean;
  onSubmit: () => void;
  onClose: () => void;
  children: ReactNode;
}) {
  const { t } = useI18n();
  const id = useId();
  const close = () => !busy && onClose();

  function submit(e: FormEvent) {
    e.preventDefault();
    if (!busy && !blocked) onSubmit();
  }

  return (
    <Sheet labelledBy={id} describedBy={describedBy} onClose={close}>
      <h2 id={id} className="font-sans text-xl font-semibold text-heading">
        {title}
      </h2>
      <form noValidate onSubmit={submit} className="flex flex-col gap-4">
        {children}
        {error && <FormError>{error}</FormError>}
        <div className="grid grid-cols-[auto_1fr] gap-2.5">
          <Button
            variant="outline"
            aria-disabled={busy}
            className="aria-disabled:opacity-50"
            onClick={close}
          >
            {cancelLabel ?? t.common.cancel}
          </Button>
          {/* While busy not `disabled`: the button just pressed would lose the focus. */}
          <Button
            type="submit"
            disabled={blocked}
            aria-disabled={busy}
            className="aria-disabled:opacity-50"
          >
            {submitLabel}
          </Button>
        </div>
      </form>
    </Sheet>
  );
}
