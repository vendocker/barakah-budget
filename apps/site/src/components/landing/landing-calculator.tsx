'use client';

import { formatTaka, parseAmount } from '@barakah/shared/amount';
import { Button } from '@barakah/ui/components/ui/button';
import { useI18n } from '@barakah/ui/i18n/client';
import { Clock, LockKeyhole, TriangleAlert } from '@barakah/ui/icons';
import { type ReactNode, useId, useState } from 'react';
import { calculateLandingRunway, DAYS_PER_MONTH } from '../../lib/runway';

type Locale = 'bn' | 'en';
const TERMS = [3, 6, 9, 12] as const;
type Term = (typeof TERMS)[number];

/** The example the page opens with, in taka. */
const EXAMPLE = { savings: 120_000, expense: 45_000, income: 55_000 };
type Field = keyof typeof EXAMPLE;

const LABELS: Record<Field, Record<Locale, string>> = {
  savings: { bn: 'এখন হাতে আর ব্যাংকে মোট সঞ্চয়', en: 'Savings in hand and bank' },
  expense: { bn: 'মাসে সংসারের খরচ', en: 'Monthly household expenses' },
  income: { bn: 'মাসিক আয়', en: 'Monthly income' },
};

const formatNumber = (value: number, locale: Locale) =>
  value.toLocaleString(locale === 'bn' ? 'bn-BD' : 'en-US');

// Group only after editing so that typing in the middle never moves the caret.
function groupBanglaAmount(text: string) {
  const amount = parseAmount(text);
  if (!amount.ok) return text;
  const fraction = text.trim().split('.')[1];
  // Keep the original precision instead of silently rounding what was entered.
  if (fraction && fraction.length > 2) return text;
  return (amount.value / 100).toLocaleString('bn-BD', {
    minimumFractionDigits: fraction?.length ?? 0,
    maximumFractionDigits: 2,
  });
}

/** Paisa; an empty field is zero, null is not an amount. */
function toPaisa(text: string): number | null {
  const amount = parseAmount(text);
  if (amount.ok) return amount.value;
  return amount.error === 'empty' ? 0 : null;
}

function count(value: number, unit: 'day' | 'month', locale: Locale) {
  if (locale === 'bn') return `${formatNumber(value, locale)} ${unit === 'day' ? 'দিন' : 'মাস'}`;
  return `${formatNumber(value, locale)} ${unit}${value === 1 ? '' : 's'}`;
}

/** 80 -> "2 months 20 days", 60 -> "2 months", 20 -> "20 days". */
function duration(days: number, locale: Locale) {
  const months = Math.floor(days / DAYS_PER_MONTH);
  const rest = days % DAYS_PER_MONTH;
  return [months && count(months, 'month', locale), rest && count(rest, 'day', locale)]
    .filter(Boolean)
    .join(' ');
}

export function LandingCalculator({ startUrl }: { startUrl: string }) {
  const { locale } = useI18n();
  const bn = locale === 'bn';
  const id = useId();
  /** What they typed. Until then a field shows the example in the language of the page. */
  const [typed, setTyped] = useState<Partial<Record<Field, string>>>({});
  const [term, setTerm] = useState<Term>(6);
  const text = (field: Field) => typed[field] ?? formatNumber(EXAMPLE[field], locale);
  const paisa = {
    savings: toPaisa(text('savings')),
    expense: toPaisa(text('expense')),
    income: toPaisa(text('income')),
  };

  const messageId = `${id}-message`;
  let result: ReactNode;
  let short = false;
  if (paisa.savings === null || paisa.expense === null || paisa.income === null) {
    result = (
      <p id={messageId} className="landing-result-empty">
        {bn ? 'সঠিক অঙ্ক লিখুন' : 'Enter valid amounts to see your estimate.'}
      </p>
    );
  } else if (paisa.expense === 0) {
    result = (
      <p className="landing-result-empty">
        {bn
          ? 'হিসাব দেখতে মাসে সংসারের খরচ লিখুন।'
          : 'Enter your monthly expenses to see your estimate.'}
      </p>
    );
  } else {
    const estimate = calculateLandingRunway({
      savingsMinor: paisa.savings,
      expenseMinor: paisa.expense,
      incomeMinor: paisa.income,
      monthsUntilIncome: term,
    });
    short = estimate.shortfallMinor > 0;
    result = <Estimate locale={locale} term={term} result={estimate} />;
  }

  return (
    <div className="landing-calc-wrap">
      <div className="landing-card landing-calc">
        {(Object.keys(EXAMPLE) as Field[]).map((field) => (
          <label className="landing-field" key={field} htmlFor={`${id}-${field}`}>
            <span>{LABELS[field][locale]}</span>
            <span className="landing-money-input">
              <span aria-hidden="true">৳</span>
              <input
                id={`${id}-${field}`}
                inputMode="decimal"
                autoComplete="off"
                value={text(field)}
                onChange={(event) => setTyped({ ...typed, [field]: event.target.value })}
                onBlur={() => {
                  const value = typed[field];
                  if (bn && value !== undefined) {
                    setTyped({ ...typed, [field]: groupBanglaAmount(value) });
                  }
                }}
                aria-invalid={paisa[field] === null || undefined}
                aria-describedby={paisa[field] === null ? messageId : undefined}
              />
            </span>
          </label>
        ))}
        <fieldset className="landing-term">
          <legend>
            {bn ? 'আয় বন্ধ হলে নতুন আয় শুরু হতে কত মাস লাগতে পারে' : 'Months until income starts again'}
          </legend>
          <div className="landing-chip-row">
            {TERMS.map((months) => (
              <Button
                key={months}
                aria-label={count(months, 'month', locale)}
                aria-pressed={term === months}
                onClick={() => setTerm(months)}
                className={term === months ? 'landing-chip is-selected' : 'landing-chip'}
                variant="outline"
              >
                {formatNumber(months, locale)}
              </Button>
            ))}
          </div>
        </fieldset>
        <p className="landing-privacy">
          <LockKeyhole size={14} aria-hidden="true" />
          {bn
            ? 'সংখ্যাগুলো কোথাও পাঠানো হয় না, হিসাব আপনার ডিভাইসেই হয়'
            : 'Your numbers stay on this device and are never sent anywhere'}
        </p>
      </div>
      <section className="landing-result" aria-label={bn ? 'হিসাবের ফল' : 'Calculation result'}>
        <div aria-live="polite" aria-atomic="true">
          {result}
        </div>
        {short && (
          <>
            <a href={startUrl} className="landing-button">
              {bn ? 'ঘাটতি কমানো আজই শুরু করুন' : 'Start closing the gap today'}
            </a>
            <p className="landing-result-note">
              {bn ? 'ফ্রি · কার্ড লাগে না' : 'Free · no card needed'}
            </p>
          </>
        )}
      </section>
    </div>
  );
}

function Estimate({
  locale,
  term,
  result,
}: {
  locale: Locale;
  term: Term;
  result: ReturnType<typeof calculateLandingRunway>;
}) {
  const bn = locale === 'bn';
  const days = result.runwayDays ?? 0;
  const covered = result.shortfallMinor === 0;
  const width = Math.min(100, (days / (term * DAYS_PER_MONTH)) * 100);

  let filling: ReactNode = null;
  if (!covered && result.monthsToFill === null) {
    filling = bn
      ? 'খরচ আয়ের সমান বা বেশি, তাই ঘাটতি পূরণের সময় হিসাব করা যাচ্ছে না।'
      : 'Income does not exceed expenses, so the shortfall cannot be filled from monthly savings.';
  } else if (!covered && result.monthsToFill !== null) {
    const surplus = formatTaka(result.monthlySurplusMinor, locale);
    filling = (
      <>
        {bn
          ? `এখন মাসে জমছে ${surplus}। এই হারে ঘাটতি পূরণ হতে লাগবে `
          : `At a monthly surplus of ${surplus}, filling the gap takes `}
        <b>{count(result.monthsToFill, 'month', locale)}</b>
      </>
    );
  }

  return (
    <div className={covered ? 'landing-estimate is-covered' : 'landing-estimate'}>
      <p className="landing-sub">
        {bn ? 'আয় বন্ধ হলে আপনার সঞ্চয় চলবে' : 'Your savings could cover expenses for'}
      </p>
      <div className="landing-result-number">
        <strong>{count(days, 'day', locale)}</strong>
        {days >= DAYS_PER_MONTH && <span>{duration(days, locale)}</span>}
      </div>
      <div className="landing-progress" aria-hidden="true">
        <span style={{ width: `${width}%` }} />
        <i />
      </div>
      <div className="landing-progress-labels">
        <span>{bn ? 'আজ' : 'Today'}</span>
        <span>
          {bn ? 'নতুন আয় শুরু: ' : 'Income resumes: '}
          {count(term, 'month', locale)}
        </span>
      </div>
      <div className="landing-result-details">
        {covered ? (
          <p>
            {bn
              ? 'নির্বাচিত সময়ের খরচ মেটানোর মতো সঞ্চয় আছে।'
              : 'Your savings cover the selected period.'}
          </p>
        ) : (
          <>
            <div>
              <TriangleAlert size={20} aria-hidden="true" />
              {/* One element, so that the row does not lay the sentence out as columns. */}
              <p>
                {bn ? 'নতুন আয়ের আগে ' : 'Before new income, '}
                <b>{duration(result.uncoveredDays, locale)}</b>
                {bn ? ' হাত খালি থাকবে। ঘাটতি ' : ' remain uncovered. Shortfall: '}
                <b>{formatTaka(result.shortfallMinor, locale)}</b>
              </p>
            </div>
            <div className="is-savings">
              <Clock size={20} aria-hidden="true" />
              <p>{filling}</p>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
