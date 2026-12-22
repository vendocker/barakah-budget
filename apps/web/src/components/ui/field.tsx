'use client';

import { type InputHTMLAttributes, type ReactNode, type SelectHTMLAttributes, useId } from 'react';

interface Common {
  label: string;
  hint?: ReactNode;
  /** Messages for this field (e.g. from the API's 400 `errors`). */
  error?: string[];
}

function useDescribedBy(hint: unknown, error?: string[]) {
  const id = useId();
  const hintId = hint ? `${id}-hint` : undefined;
  const errorId = error?.length ? `${id}-error` : undefined;
  return {
    id,
    hintId,
    errorId,
    describedBy: [errorId, hintId].filter(Boolean).join(' ') || undefined,
  };
}

function Messages({
  hint,
  hintId,
  error,
  errorId,
}: {
  hint?: ReactNode;
  hintId?: string;
  error?: string[];
  errorId?: string;
}) {
  return (
    <>
      {errorId && (
        <span id={errorId} className="field-error">
          {error?.join(' ')}
        </span>
      )}
      {hintId && (
        <span id={hintId} className="field-hint">
          {hint}
        </span>
      )}
    </>
  );
}

export function TextField({
  label,
  hint,
  error,
  className,
  ...input
}: Common & InputHTMLAttributes<HTMLInputElement>) {
  const { id, hintId, errorId, describedBy } = useDescribedBy(hint, error);
  return (
    <div className="field">
      <label className="field-label" htmlFor={input.id ?? id}>
        {label}
      </label>
      <input
        id={id}
        className={`input ${className ?? ''}`}
        aria-invalid={errorId ? true : undefined}
        aria-describedby={describedBy}
        {...input}
      />
      <Messages hint={hint} hintId={hintId} error={error} errorId={errorId} />
    </div>
  );
}

export function SelectField({
  label,
  hint,
  error,
  children,
  ...select
}: Common & SelectHTMLAttributes<HTMLSelectElement>) {
  const { id, hintId, errorId, describedBy } = useDescribedBy(hint, error);
  return (
    <div className="field">
      <label className="field-label" htmlFor={select.id ?? id}>
        {label}
      </label>
      <select
        id={id}
        className="select"
        aria-invalid={errorId ? true : undefined}
        aria-describedby={describedBy}
        {...select}
      >
        {children}
      </select>
      <Messages hint={hint} hintId={hintId} error={error} errorId={errorId} />
    </div>
  );
}

/** Form-level status, announced to screen readers. */
export function FormAlert({
  message,
  tone = 'error',
}: {
  message?: string;
  tone?: 'error' | 'success';
}) {
  return (
    <div role={tone === 'error' ? 'alert' : 'status'} aria-live="polite">
      {message && (
        <p className={`alert ${tone === 'success' ? 'alert--success' : ''}`}>{message}</p>
      )}
    </div>
  );
}
