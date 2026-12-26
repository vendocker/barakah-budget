'use client';

import {
  type Answers,
  classify,
  computeStatus,
  formatTaka,
  goalShortfall,
  normalizeItemKey,
  OVERRIDE_REASON_MAX,
  previewAdd,
  type QuestionKey,
  type StatusInput,
  type Tier,
  type Verdict,
  wantChecks,
} from '@barakah/shared';
import { Button } from '@barakah/ui/components/ui/button';
import { Sheet } from '@barakah/ui/components/ui/sheet';
import { Skeleton } from '@barakah/ui/components/ui/skeleton';
import { useI18n } from '@barakah/ui/i18n/client';
import { cn } from '@barakah/ui/lib/utils';
import { Check, ChevronLeft, TriangleAlert, X } from 'lucide-react';
import { type ReactNode, useEffect, useId, useRef, useState } from 'react';
import type { SaveResult } from '../../lib/ledger-change';
import { formatQuantity } from '../../lib/plan-draft';
import { getVerdict, saveVerdict } from '../../lib/plan-actions';
import { FormError } from '../auth/parts';
import { useReligiousContent } from '../religious-content';
import { control } from '../shell/styles';
import { useSource } from './sources-sheet';

export type ClassifyResult = {
  tier: Tier;
  excess: boolean;
  answers: Answers;
  overrideReason?: string;
};

const ORDER = ['halal', 'risk', 'hardship', 'excess'] as const;
type Question = (typeof ORDER)[number];
const TIERS: Tier[] = ['necessity', 'need', 'want'];
const TIER_SOURCE = {
  necessity: 'risk',
  need: 'hardship',
  want: 'want',
} as const satisfies Record<Tier, QuestionKey>;

const card = 'flex flex-col gap-3 rounded-2xl bg-inset p-[18px]';
const small = 'text-[13px] leading-[18px]! text-muted-foreground';
const quiet = 'flex min-h-11 items-center gap-1.5 rounded-lg p-0 text-[15px] text-muted-foreground';

/**
 * The need or want check before something is planned or bought (Classify.html). Asks the questions
 * in order, or none when this ledger already has a verdict for the item; then shows the tier and,
 * for a want, two gentle checks. Warnings never block. `onDone` comes after the verdict is saved;
 * unmount it then.
 */
export function ClassifySheet({
  ledgerId,
  name,
  amountMinor,
  kind,
  statusInput,
  showBalancePreview = true,
  onDone,
  onClose,
}: {
  ledgerId: string;
  name: string;
  amountMinor: number;
  kind: 'plan' | 'expense';
  statusInput: StatusInput;
  showBalancePreview?: boolean;
  onDone: (result: ClassifyResult) => void;
  onClose: () => void;
}) {
  const { t, locale } = useI18n();
  const titleId = useId();
  const itemKey = normalizeItemKey(name);
  /** The remembered verdict; undefined while it is being looked up. */
  const [stored, setStored] = useState<Verdict | null>();
  const [given, setGiven] = useState<Partial<Answers>>({});
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState<string>();

  useEffect(() => {
    let current = true;
    getVerdict(ledgerId, itemKey)
      .catch(() => null)
      .then((verdict) => current && setStored(verdict));
    return () => {
      current = false;
    };
  }, [ledgerId, itemKey]);

  const { halal, ...rest } = given;
  const answers: Answers | null = stored
    ? stored.answers
    : halal === undefined
      ? null
      : { halal, ...rest };
  const result = stored
    ? { status: 'classified' as const, tier: stored.tier, excess: Boolean(stored.answers.excess) }
    : answers
      ? classify(answers)
      : { status: 'needs_answer' as const, next: 'halal' as const };

  const after = previewAdd(statusInput, { kind, amount: amountMinor });
  const left = {
    text: kind === 'plan' ? t.classify.after : t.classify.afterExpense,
    amount: formatTaka(kind === 'plan' ? after.plannedLeft : after.availableNow, locale),
  };
  // Going over the plan matters when planning; an expense is judged on the saving goal alone.
  const behind = Math.max(goalShortfall(after), kind === 'plan' ? -after.plannedLeft : 0);

  function goBack() {
    setFailed(undefined);
    const last = ORDER.findLast((q) => given[q] !== undefined);
    if (last) setGiven({ ...given, [last]: undefined });
  }

  async function confirm(answered: Answers, tier: Tier, excess: boolean, overrideReason?: string) {
    setBusy(true);
    setFailed(undefined);
    const reason = overrideReason === undefined ? {} : { overrideReason };
    if (!stored || overrideReason !== undefined) {
      const body = { tier, answers: { ...answered, halal: true as const }, ...reason };
      const saved = await saveVerdict(ledgerId, itemKey, body).catch((): SaveResult => ({
        ok: false,
      }));
      if (!saved.ok) {
        setFailed(saved.denied ? t.errors.noLongerAllowed : t.classify.saveFailed);
        setBusy(false);
        return;
      }
    }
    onDone({ tier, excess, answers: answered, ...reason });
  }

  const back = halal !== undefined && !stored && (
    <button
      type="button"
      data-slot="button"
      aria-disabled={busy}
      onClick={() => !busy && goBack()}
      className={cn(control, quiet)}
    >
      <ChevronLeft aria-hidden="true" className="size-[18px]" />
      {t.classify.back}
    </button>
  );

  let body: ReactNode;
  if (stored === undefined) {
    body = <Loading label={t.common.loading} />;
  } else if (result.status === 'not_halal') {
    body = (
      <>
        <Focused className={cn(card, 'text-base leading-relaxed!')}>{t.classify.notHalal}</Focused>
        <div className="grid grid-cols-2 gap-2.5">
          <Button variant="outline" onClick={goBack}>
            {t.classify.back}
          </Button>
          <Button onClick={onClose}>{t.classify.close}</Button>
        </div>
      </>
    );
  } else if (result.status === 'needs_answer') {
    body = (
      <>
        <QuestionStep
          key={result.next}
          question={result.next}
          onAnswer={(yes) => setGiven({ ...given, [result.next]: yes })}
        />
        <div className="flex items-center justify-between gap-3">
          {back}
          {showBalancePreview && (
            <p className="ms-auto text-end text-sm text-muted-foreground">
              {left.text(left.amount)}
            </p>
          )}
        </div>
      </>
    );
  } else {
    body = (
      <VerdictStep
        // Checking again starts afresh.
        key={stored ? 'stored' : 'answered'}
        remembered={Boolean(stored)}
        tier={result.tier}
        excess={result.excess}
        checks={wantChecks(amountMinor, computeStatus(statusInput))}
        after={showBalancePreview ? left.text(left.amount) : null}
        behind={
          showBalancePreview && behind > 0 ? t.classify.behind(formatTaka(behind, locale)) : null
        }
        back={back}
        busy={busy}
        failed={failed}
        onReask={() => {
          setFailed(undefined);
          setStored(null);
        }}
        onKeep={() => setFailed(undefined)}
        onConfirm={(tier, reason) => confirm(answers as Answers, tier, result.excess, reason)}
      />
    );
  }

  return (
    <Sheet labelledBy={titleId} onClose={() => !busy && onClose()}>
      <div className="flex items-start gap-3">
        <div className="min-w-0 flex-1">
          <h2 id={titleId} className="font-sans text-xl font-semibold text-heading">
            {t.classify.title}
          </h2>
          <p className="mt-1 text-[15px] wrap-break-word text-muted-foreground">
            {t.classify.forItem(name.trim(), formatTaka(amountMinor, locale))}
          </p>
        </div>
        <button
          type="button"
          data-slot="button"
          aria-label={t.classify.close}
          aria-disabled={busy}
          onClick={() => !busy && onClose()}
          className={cn(
            control,
            'flex size-11 shrink-0 items-center justify-center rounded-full border border-solid border-border-strong',
          )}
        >
          <X aria-hidden="true" className="size-5" />
        </button>
      </div>
      {body}
    </Sheet>
  );
}

function Loading({ label }: { label: string }) {
  return (
    <>
      <span role="status" className="sr-only">
        {label}
      </span>
      <Skeleton className="h-1 rounded-full" />
      <Skeleton className="h-40 rounded-2xl" />
      <div className="grid grid-cols-2 gap-2.5">
        <Skeleton className="h-14 rounded-[14px]" />
        <Skeleton className="h-14 rounded-[14px]" />
      </div>
    </>
  );
}

/**
 * Takes the focus when it appears: the button that led here is gone, and this is what is new. No
 * ring, also not the one of the old pages (base.css): it is nothing to press.
 */
function Focused({ className, children }: { className?: string; children: ReactNode }) {
  const ref = useRef<HTMLParagraphElement>(null);
  useEffect(() => ref.current?.focus(), []);
  return (
    <p ref={ref} tabIndex={-1} className={cn('shadow-none! outline-none', className)}>
      {children}
    </p>
  );
}

function QuestionStep({
  question,
  onAnswer,
}: {
  question: Question;
  onAnswer: (yes: boolean) => void;
}) {
  const { t, locale } = useI18n();
  const { button, source } = useSource(question, t.classify.sourceButton, true);
  const step = ORDER.indexOf(question) + 1;
  const digit = (n: number) => formatQuantity(String(n), locale);
  const answer = 'min-h-14 rounded-[14px] text-[17px] font-semibold';
  return (
    <>
      <div aria-hidden="true" className="flex gap-1.5">
        {ORDER.map((q, i) => (
          <div
            key={q}
            className={cn('h-1 flex-1 rounded-full', i < step ? 'bg-primary' : 'bg-border')}
          />
        ))}
      </div>
      <div className={card}>
        <p className={small}>{t.classify.step(digit(step), digit(ORDER.length))}</p>
        <Focused className="text-lg leading-[1.6]! font-medium">{t.classify.q[question]}</Focused>
        {button}
      </div>
      {source}
      <div className="grid grid-cols-2 gap-2.5">
        <Button
          variant="outline"
          className={cn(answer, 'bg-background')}
          onClick={() => onAnswer(false)}
        >
          <X aria-hidden="true" />
          {t.classify.no}
        </Button>
        <Button className={answer} onClick={() => onAnswer(true)}>
          <Check aria-hidden="true" />
          {t.classify.yes}
        </Button>
      </div>
    </>
  );
}

function VerdictStep({
  remembered,
  tier: judged,
  excess,
  checks,
  after,
  behind,
  back,
  busy,
  failed,
  onReask,
  onKeep,
  onConfirm,
}: {
  remembered: boolean;
  tier: Tier;
  excess: boolean;
  checks: ReturnType<typeof wantChecks>;
  after: string | null;
  behind: string | null;
  back: ReactNode;
  busy: boolean;
  /** Why it could not be saved. */
  failed?: string;
  onReask: () => void;
  /** They keep the verdict after all. */
  onKeep: () => void;
  onConfirm: (tier: Tier, overrideReason?: string) => void;
}) {
  const { t } = useI18n();
  const id = useId();
  /** The tier they chose instead; null while they keep the verdict. */
  const [override, setOverride] = useState<Tier | null>(null);
  const [reason, setReason] = useState('');
  const tier = override ?? judged;
  const reasonText = reason.trim();

  return (
    <>
      {remembered && <p className="text-sm text-muted-foreground">{t.classify.remembered}</p>}
      <TierCard key={tier} tier={tier} focus={override === null} />
      {excess && <p className="text-sm">{t.classify.excessNudge}</p>}
      {after !== null && tier === 'want' && <WantChecks {...checks} />}
      <div className="flex flex-col gap-1 text-sm text-muted-foreground">
        {after && <p>{after}</p>}
        {behind && <p className="font-medium text-savings">{behind}</p>}
      </div>

      {override ? (
        <div className="flex flex-col gap-3">
          <div role="group" aria-label={t.classify.override} className="flex flex-wrap gap-2">
            {TIERS.map((x) => (
              <button
                key={x}
                type="button"
                data-slot="button"
                // The button that opened this is gone; go on from here.
                autoFocus={x === judged}
                aria-pressed={x === tier}
                onClick={() => setOverride(x)}
                className={cn(
                  control,
                  'min-h-11 rounded-full border border-solid px-3.5 text-sm',
                  x === tier
                    ? 'border-primary bg-primary font-semibold text-primary-foreground'
                    : 'border-border-strong font-medium text-foreground',
                )}
              >
                {t.classify.tier[x]}
              </button>
            ))}
          </div>
          <div className="flex flex-col gap-2">
            <label htmlFor={`${id}-reason`} className="text-sm font-medium">
              {t.classify.overrideReason}
            </label>
            <p id={`${id}-hint`} className={small}>
              {t.classify.overrideHint}
            </p>
            <textarea
              id={`${id}-reason`}
              data-slot="input"
              aria-describedby={`${id}-hint`}
              rows={2}
              maxLength={OVERRIDE_REASON_MAX}
              readOnly={busy}
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              className="w-full resize-none rounded-lg border border-solid border-border-strong bg-background p-3.5 text-base text-foreground focus-visible:outline-2 focus-visible:outline-primary"
            />
          </div>
          <button
            type="button"
            data-slot="button"
            aria-disabled={busy}
            onClick={() => {
              if (busy) return;
              setOverride(null);
              setReason('');
              onKeep();
            }}
            className={cn(control, quiet, 'self-start')}
          >
            {t.common.cancel}
          </button>
        </div>
      ) : (
        <div className="flex flex-wrap items-center justify-between gap-x-4">
          {remembered ? (
            <button
              type="button"
              data-slot="button"
              aria-disabled={busy}
              onClick={() => !busy && onReask()}
              className={cn(control, quiet)}
            >
              {t.classify.reask}
            </button>
          ) : (
            back
          )}
          <button
            type="button"
            data-slot="button"
            aria-disabled={busy}
            onClick={() => !busy && setOverride(judged)}
            className={cn(control, quiet, 'text-primary')}
          >
            {t.classify.override}
          </button>
        </div>
      )}

      {failed && <FormError>{failed}</FormError>}
      <Button
        // Not `disabled` while busy: the button just pressed would lose the focus.
        disabled={override !== null && !reasonText}
        aria-disabled={busy || undefined}
        className="min-h-14 rounded-[14px] text-[17px] aria-disabled:opacity-50"
        onClick={() => !busy && onConfirm(tier, override ? reasonText : undefined)}
      >
        {busy ? t.classify.saving : t.classify.confirm}
      </Button>
    </>
  );
}

function TierCard({ tier, focus }: { tier: Tier; focus: boolean }) {
  const { t } = useI18n();
  const religious = useReligiousContent();
  const { button, source } = useSource(TIER_SOURCE[tier], t.classify.tierSource);
  const text = (
    <>
      <span className="text-xl font-semibold text-heading">{t.classify.tier[tier]}</span>
      {religious && (
        <>
          {' '}
          <span className="text-sm text-muted-foreground">{t.classify.tierClassical[tier]}</span>
        </>
      )}
    </>
  );
  return (
    <>
      <div className={cn(card, 'gap-1')}>
        <p className={small}>{t.classify.result}</p>
        <div className="flex items-center justify-between gap-2">
          {focus ? <Focused>{text}</Focused> : <p>{text}</p>}
          {button}
        </div>
      </div>
      {source}
    </>
  );
}

function WantChecks({ affordTwice, fullAmountNow }: ReturnType<typeof wantChecks>) {
  const { t } = useI18n();
  const id = useId();
  const { button, source } = useSource('affordTwice', t.classify.sourceButtonOwn);
  return (
    <section aria-labelledby={id} className="flex flex-col gap-2">
      <h3 id={id} className="font-sans text-sm font-semibold">
        {t.classify.wantChecks}
      </h3>
      <ul className="m-0 flex list-none flex-col gap-1 p-0">
        <CheckRow ok={affordTwice} text={affordTwice ? t.classify.twiceOk : t.classify.twiceNo}>
          <span className="rounded-[10px] bg-muted px-2 py-0.5 text-xs leading-4! text-muted-foreground">
            {t.classify.ownRule}
          </span>
          {button}
        </CheckRow>
        <CheckRow ok={fullAmountNow} text={fullAmountNow ? t.classify.fullOk : t.classify.fullNo} />
      </ul>
      {source}
      {!(affordTwice && fullAmountNow) && <p className={small}>{t.classify.warnHint}</p>}
    </section>
  );
}

function CheckRow({ ok, text, children }: { ok: boolean; text: string; children?: ReactNode }) {
  const Icon = ok ? Check : TriangleAlert;
  return (
    <li className="flex min-h-11 items-center gap-2 text-sm">
      <Icon
        aria-hidden="true"
        className={cn('size-[18px] shrink-0', ok ? 'text-primary' : 'text-savings')}
      />
      <span className={cn('min-w-0 flex-1', !ok && 'font-medium')}>{text}</span>
      {children}
    </li>
  );
}
