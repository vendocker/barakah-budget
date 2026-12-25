'use client';

import { parseMajorToMinor } from '@barakah/shared/money';
import { Button } from '@barakah/ui/components/ui/button';
import { LockKeyhole } from '@barakah/ui/icons';
import { useI18n } from '@barakah/ui/i18n/client';
import { useId, useState } from 'react';
import { calculateLandingRunway } from '../../lib/runway';

const TERMS = [3, 6, 9, 12] as const;
type Term = (typeof TERMS)[number];

function parseAmount(value: string): number | null {
  if (value.trim() === '') return 0;
  try {
    const amount = parseMajorToMinor(value.trim());
    return amount !== null && amount >= 0 ? amount : null;
  } catch {
    return null;
  }
}

function daysLabel(days: number, locale: 'bn' | 'en') {
  return locale === 'bn' ? `${days.toLocaleString('bn-BD')} দিন` : `${days} days`;
}

function durationLabel(days: number, locale: 'bn' | 'en') {
  const months = Math.floor(days / 30);
  const rest = days % 30;
  if (locale === 'bn')
    return `${months.toLocaleString('bn-BD')} মাস ${rest.toLocaleString('bn-BD')} দিন`;
  return `${months} months ${rest} days`;
}

export function LandingCalculator() {
  const { locale, fmt } = useI18n();
  const id = useId();
  const [savings, setSavings] = useState('120000');
  const [expense, setExpense] = useState('45000');
  const [income, setIncome] = useState('55000');
  const [term, setTerm] = useState<Term>(6);
  const values = [parseAmount(savings), parseAmount(expense), parseAmount(income)];
  const invalid = values.some((value) => value === null);
  const result = invalid
    ? null
    : calculateLandingRunway({
        savingsMinor: values[0] ?? 0,
        expenseMinor: values[1] ?? 0,
        incomeMinor: values[2] ?? 0,
        monthsUntilIncome: term,
      });
  const bn = locale === 'bn';
  const money = (amount: number) => fmt.money(amount, 'BDT');
  const fields = [
    {
      label: bn ? 'এখন হাতে আর ব্যাংকে মোট সঞ্চয়' : 'Savings in hand and bank',
      value: savings,
      set: setSavings,
    },
    {
      label: bn ? 'মাসে সংসারের খরচ' : 'Monthly household expenses',
      value: expense,
      set: setExpense,
    },
    { label: bn ? 'মাসিক আয়' : 'Monthly income', value: income, set: setIncome },
  ];

  return (
    <div className="landing-calc-wrap">
      <div className="landing-card landing-calc">
        {fields.map((field, index) => (
          <label className="landing-field" key={field.label} htmlFor={`${id}-${index}`}>
            <span>{field.label}</span>
            <span className="landing-money-input">
              <span aria-hidden="true">৳</span>
              <input
                id={`${id}-${index}`}
                inputMode="decimal"
                autoComplete="off"
                value={field.value}
                onChange={(event) => field.set(event.target.value)}
                aria-invalid={values[index] === null || undefined}
              />
            </span>
          </label>
        ))}
        <fieldset className="landing-term">
          <legend>
            {bn ? 'আয় বন্ধ হলে নতুন আয় শুরু হতে কত মাস লাগতে পারে' : 'Months until income starts again'}
          </legend>
          <div className="landing-chip-row" role="group" aria-label={bn ? 'মাস' : 'Months'}>
            {TERMS.map((months) => (
              <Button
                key={months}
                aria-pressed={term === months}
                onClick={() => setTerm(months)}
                className={term === months ? 'landing-chip is-selected' : 'landing-chip'}
                variant="outline"
              >
                {bn ? months.toLocaleString('bn-BD') : months}
              </Button>
            ))}
          </div>
        </fieldset>
        <p className="landing-privacy">
          <LockKeyhole size={14} aria-hidden="true" />
          {bn
            ? 'সংখ্যাগুলো কোথাও পাঠানো হয় না, হিসাব আপনার ফোনেই হয়'
            : 'Your numbers stay on this device and are never sent anywhere'}
        </p>
      </div>

      <section
        className="landing-result"
        aria-live="polite"
        aria-atomic="true"
        aria-label={bn ? 'হিসাবের ফল' : 'Calculation result'}
      >
        {result === null ? (
          <p className="landing-result-empty">
            {bn ? 'সঠিক অঙ্ক লিখুন' : 'Enter valid amounts to see your estimate.'}
          </p>
        ) : (
          <>
            <p className="landing-sub">
              {bn ? 'আয় বন্ধ হলে আপনার সঞ্চয় চলবে' : 'Your savings could cover expenses for'}
            </p>
            <div className="landing-result-number">
              <strong>
                {result.runwayDays === null
                  ? bn
                    ? 'সীমাহীন'
                    : 'No expenses'
                  : daysLabel(result.runwayDays, locale)}
              </strong>
              {result.runwayDays !== null && (
                <span>{durationLabel(result.runwayDays, locale)}</span>
              )}
            </div>
            <div
              className="landing-progress"
              role="img"
              aria-label={
                result.savingsCoverPlan
                  ? bn
                    ? 'নির্বাচিত সময়ের খরচ মেটানোর মতো সঞ্চয় আছে'
                    : 'Savings cover the selected period'
                  : bn
                    ? 'নির্বাচিত সময়ের সব খরচ মেটানোর মতো সঞ্চয় নেই'
                    : 'Savings do not cover the selected period'
              }
            >
              <span
                style={{
                  width: `${result.runwayDays === null ? 100 : Math.min(100, (result.runwayDays / (term * 30)) * 100)}%`,
                }}
              />
              <i aria-hidden="true" />
            </div>
            <div className="landing-progress-labels">
              <span>{bn ? 'আজ' : 'Today'}</span>
              <span>
                {bn
                  ? `নতুন আয় শুরু: ${term.toLocaleString('bn-BD')} মাস`
                  : `Income resumes: ${term} months`}
              </span>
            </div>
            <div className="landing-result-details">
              <p>
                <span className="landing-alert-dot" aria-hidden="true" />
                {result.uncoveredDays === 0 ? (
                  bn ? (
                    'নির্বাচিত সময়ের খরচ মেটানোর মতো সঞ্চয় আছে।'
                  ) : (
                    'Your savings cover the selected period.'
                  )
                ) : (
                  <>
                    {bn ? 'নতুন আয়ের আগে ' : 'Before new income, '}
                    <b>{durationLabel(result.uncoveredDays, locale)}</b>
                    {bn ? ' হাত খালি থাকবে। ঘাটতি ' : ' remain uncovered. Shortfall: '}
                    <b>{money(result.shortfallMinor)}</b>
                  </>
                )}
              </p>
              <p>
                <span className="landing-clock-dot" aria-hidden="true" />
                {result.monthlySurplusMinor === 0 ? (
                  bn ? (
                    'খরচ আয়ের সমান বা বেশি, তাই ঘাটতি পূরণের সময় হিসাব করা যাচ্ছে না।'
                  ) : (
                    'Income does not exceed expenses, so the shortfall cannot be filled from monthly savings.'
                  )
                ) : result.shortfallMinor === 0 ? (
                  bn ? (
                    'এই সময়ের জন্য আর কোনো ঘাটতি নেই।'
                  ) : (
                    'There is no shortfall for this period.'
                  )
                ) : (
                  <>
                    {bn
                      ? `এখন মাসে জমছে ${money(result.monthlySurplusMinor)}। এই হারে ঘাটতি পূরণ হতে লাগবে `
                      : `At a monthly surplus of ${money(result.monthlySurplusMinor)}, filling the gap takes `}
                    <b>
                      {bn
                        ? `${result.monthsToFill?.toLocaleString('bn-BD')} মাস`
                        : `${result.monthsToFill} months`}
                    </b>
                  </>
                )}
              </p>
            </div>
          </>
        )}
      </section>
    </div>
  );
}
