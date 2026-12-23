'use client';

import { parseMajorToMinor } from '@barakah/shared';
import Link from 'next/link';
import { type ReactNode, useId, useState } from 'react';
import { useI18n } from '@barakah/ui/i18n/client';
import {
  calculateRunway,
  DAYS_PER_MONTH,
  RUNWAY_SCALE_MONTHS,
  type RunwayVerdict,
  type SavingsAnswer,
} from '../../lib/runway';

const CURRENCIES = ['BDT', 'USD'] as const;
type Currency = (typeof CURRENCIES)[number];
const ANSWERS: SavingsAnswer[] = ['yes', 'zero', 'undisclosed'];
const VERDICT_TONE: Record<RunwayVerdict, string> = {
  critical: 'expense',
  rebuilding: 'gold',
  steady: 'income',
  resilient: 'income',
};

/** '' is zero; anything else must be a valid amount. */
function parseAmount(raw: string): number | null {
  const trimmed = raw.trim();
  return trimmed === '' ? 0 : parseMajorToMinor(trimmed);
}

function AmountStep({
  id,
  step,
  label,
  hint,
  error,
  value,
  onChange,
}: {
  id: string;
  step: number;
  label: ReactNode;
  hint: string;
  error: string | null;
  value: string;
  onChange: (v: string) => void;
}) {
  return (
    <div className="calc-step">
      <label className="calc-label" htmlFor={id}>
        <span className="step-num" aria-hidden="true">
          {step}
        </span>
        <span>{label}</span>
      </label>
      <input
        id={id}
        className="input input--money"
        inputMode="decimal"
        autoComplete="off"
        placeholder="0"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        aria-invalid={error ? true : undefined}
        aria-describedby={`${id}-hint`}
      />
      <span id={`${id}-hint`} className={error ? 'field-error' : 'field-hint'}>
        {error ?? hint}
      </span>
    </div>
  );
}

export function RunwayCalculator({ appUrl }: { appUrl: string }) {
  const id = useId();
  const { t, fmt } = useI18n();
  const R = t.runway;
  const [answer, setAnswer] = useState<SavingsAnswer>('yes');
  const [currency, setCurrency] = useState<Currency>('BDT');
  const [savings, setSavings] = useState('150,000');
  const [essentials, setEssentials] = useState('45,000');
  const [sadaqah, setSadaqah] = useState('');

  const savingsMinor = parseAmount(savings);
  const essentialsMinor = parseAmount(essentials);
  const sadaqahMinor = parseAmount(sadaqah);
  const invalid = {
    savings: answer === 'yes' && savingsMinor === null,
    essentials: essentialsMinor === null,
    sadaqah: sadaqahMinor === null,
  };
  const hasError = invalid.savings || invalid.essentials || invalid.sadaqah;
  const result = calculateRunway({
    answer,
    savingsMinor: savingsMinor ?? 0,
    essentialsMinor: essentialsMinor ?? 0,
    sadaqahMinor: sadaqahMinor ?? 0,
  });
  const money = (minor: number) => fmt.money(minor, currency);
  const verdict = R.verdicts[result.verdict];

  return (
    <section className="calc card" aria-labelledby={`${id}-title`}>
      <header className="calc-head">
        <p className="eyebrow">{R.eyebrow}</p>
        <h2 id={`${id}-title`}>{R.title}</h2>
        <p className="muted">{R.intro}</p>
      </header>

      <form className="calc-form" onSubmit={(e) => e.preventDefault()} noValidate>
        <fieldset className="calc-step">
          <legend>
            <span className="step-num" aria-hidden="true">
              1
            </span>
            {R.q1}
          </legend>
          <div className="segmented segmented--wrap">
            {ANSWERS.map((a) => (
              <label key={a}>
                <input
                  type="radio"
                  name={`${id}-answer`}
                  value={a}
                  checked={answer === a}
                  onChange={() => setAnswer(a)}
                />
                <span>{R.answers[a]}</span>
              </label>
            ))}
          </div>
        </fieldset>

        <div className="calc-step">
          <label className="calc-label" htmlFor={`${id}-savings`}>
            <span className="step-num" aria-hidden="true">
              2
            </span>
            <span>{R.q2}</span>
          </label>
          <div className="money-input">
            <select
              aria-label={R.currency}
              className="select"
              value={currency}
              onChange={(e) => setCurrency(e.target.value as Currency)}
            >
              {CURRENCIES.map((c) => (
                <option key={c}>{c}</option>
              ))}
            </select>
            <input
              id={`${id}-savings`}
              className="input input--money"
              inputMode="decimal"
              autoComplete="off"
              placeholder={
                answer === 'yes'
                  ? '0'
                  : answer === 'zero'
                    ? R.placeholderZero
                    : R.placeholderUndisclosed
              }
              disabled={answer !== 'yes'}
              value={answer === 'yes' ? savings : ''}
              onChange={(e) => setSavings(e.target.value)}
              aria-invalid={invalid.savings || undefined}
              aria-describedby={`${id}-savings-hint`}
            />
          </div>
          <span
            id={`${id}-savings-hint`}
            className={invalid.savings ? 'field-error' : 'field-hint'}
          >
            {invalid.savings ? R.amountError : R.q2Hint}
          </span>
        </div>

        <AmountStep
          id={`${id}-essentials`}
          step={3}
          label={R.q3}
          hint={R.q3Hint}
          error={invalid.essentials ? R.amountError : null}
          value={essentials}
          onChange={setEssentials}
        />
        <AmountStep
          id={`${id}-sadaqah`}
          step={4}
          label={
            <>
              {R.q4} <span className="faint">{t.common.optional}</span>
            </>
          }
          hint={R.q4Hint}
          error={invalid.sadaqah ? R.amountError : null}
          value={sadaqah}
          onChange={setSadaqah}
        />
      </form>

      <div className="calc-result" aria-live="polite" aria-atomic="true">
        {hasError ? (
          <p className="muted">{R.fixAmount}</p>
        ) : result.status === 'needs-spending' ? (
          <p className="muted">{R.needsSpending}</p>
        ) : result.status === 'undisclosed' ? (
          <div className="stack-sm">
            <p className="stat-label">{R.targetsLabel}</p>
            <p className="muted">{R.targetsBody(money(result.monthlyOutflowMinor))}</p>
          </div>
        ) : (
          <div className="stack-sm">
            <p className="stat-label">{answer === 'zero' ? R.startingPoint : R.estimated}</p>
            <p className="calc-runway num">
              {answer === 'zero' ? R.startingFresh : R.duration(result.months, result.days)}
            </p>
            <p>
              <span className={`badge badge--${VERDICT_TONE[result.verdict]}`}>
                {verdict.title}
              </span>{' '}
              <span className="muted">{verdict.body}</span>
            </p>
          </div>
        )}
      </div>

      {!hasError && result.status !== 'needs-spending' && (
        <>
          {result.status === 'ok' && (
            <div className="runway-bar" aria-hidden="true">
              <div className="runway-fill" style={{ width: `${result.progress * 100}%` }} />
              {result.milestones.map((m) => (
                <span
                  key={m.key}
                  className={`runway-mark ${m.reached ? 'is-reached' : ''}`}
                  style={{ left: `${(m.months / RUNWAY_SCALE_MONTHS) * 100}%` }}
                >
                  <span>{R.marks[m.key]}</span>
                </span>
              ))}
            </div>
          )}
          <ul className="milestones">
            {result.milestones.map((m) => (
              <li key={m.key} className={m.reached ? 'is-reached' : ''}>
                <span className="milestone-dot" aria-hidden="true" />
                <span className="milestone-label">{R.milestones[m.key]}</span>
                <span className="money milestone-value">
                  {result.status === 'undisclosed'
                    ? money(m.targetMinor)
                    : m.reached
                      ? R.reached
                      : R.toGo(money(m.shortfallMinor))}
                </span>
              </li>
            ))}
          </ul>
        </>
      )}

      <details className="calc-notes">
        <summary>{R.notesSummary}</summary>
        <p>{R.notesBody(DAYS_PER_MONTH)}</p>
        <p>
          <strong>{R.zakatTitle}</strong> {R.zakatBody}
        </p>
      </details>

      <div className="cluster">
        <Link href={`${appUrl}/register`} className="btn">
          {R.ctaRegister}
        </Link>
        <Link href={`${appUrl}/login`} className="btn btn--ghost">
          {R.ctaSignIn}
        </Link>
      </div>
    </section>
  );
}
