'use client';

import { toE164Bangladesh } from '@barakah/shared';
import { Button } from '@barakah/ui/components/ui/button';
import { useI18n } from '@barakah/ui/i18n/client';
import { cn } from '@barakah/ui/lib/utils';
import { ArrowRight, Check, ChevronLeft, RefreshCw, Smartphone } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { type FormEvent, useState } from 'react';
import { describeFailure, isOffline } from '../../lib/messages';
import { control } from '../shell/styles';
import { CodeInput } from './code-input';
import { FormError, IconInput } from './parts';
import { sendPhoneCode, verifyPhoneCode } from './sign-in-actions';

type Step = 'phone' | 'code';

const textButton = cn(control, 'flex min-h-11 items-center gap-1.5 px-0 text-[15px]');

/** +8801712345678 as people write it: 01712-345678. */
const localNumber = (e164: string) => `${e164.slice(3, 8)}-${e164.slice(8)}`;

/** Sign-in by phone: the number, then the code sent to it. */
export function PhoneForm({
  next,
  onStepChange,
}: {
  next: string;
  /** The code step fills the screen, so the page hides everything else. */
  onStepChange?: (step: Step) => void;
}) {
  const { t, locale } = useI18n();
  const router = useRouter();
  const [step, setStep] = useState<Step>('phone');
  const [phone, setPhone] = useState('');
  const [e164, setE164] = useState('');
  const [code, setCode] = useState('');
  const [resent, setResent] = useState(false);
  const [sending, setSending] = useState(false);
  const [verifying, setVerifying] = useState(false);
  const [error, setError] = useState<string>();

  function goTo(to: Step) {
    setStep(to);
    onStepChange?.(to);
  }

  /** Sends a code. `justSent`: one is on its way from a moment ago, so no other was sent. */
  async function send(to: string): Promise<{ ok: boolean; justSent: boolean }> {
    setSending(true);
    setError(undefined);
    const res = await sendPhoneCode(to);
    setSending(false);
    if (!res.ok) {
      if (res.code === 'too_many_codes') setError(t.auth.tooManyCodes);
      else if (res.code === 'code_just_sent') setError(t.auth.codeJustSent);
      else if (res.code === 'sms_limit_reached') setError(t.auth.smsLimitReached);
      else setError(res.status === 429 ? t.errors.rateLimited : t.auth.sendCodeFailed);
    }
    return { ok: res.ok, justSent: !res.ok && res.code === 'code_just_sent' };
  }

  async function submitPhone(e: FormEvent) {
    e.preventDefault();
    const converted = toE164Bangladesh(phone);
    if (!converted) {
      setError(t.auth.invalidPhone);
      return;
    }
    const { ok, justSent } = await send(converted);
    if (!ok && !justSent) return;
    setError(undefined);
    setE164(converted);
    setResent(false);
    goTo('code');
  }

  async function resend() {
    setResent(false);
    if (!(await send(e164)).ok) return;
    setCode('');
    setResent(true);
  }

  async function submitCode(e: FormEvent) {
    e.preventDefault();
    setVerifying(true);
    setError(undefined);
    const res = await verifyPhoneCode(e164, code, next, locale);
    if (res.ok) {
      router.replace(res.data.next);
      router.refresh();
      return;
    }
    setVerifying(false);
    setError(
      res.status === 400 ? t.auth.verifyFailed : describeFailure(res, t, { offline: isOffline() }),
    );
  }

  function changeNumber() {
    setPhone('');
    setCode('');
    setError(undefined);
    goTo('phone');
  }

  if (step === 'code') {
    return (
      <form onSubmit={submitCode} className="flex flex-col gap-7">
        <button
          type="button"
          data-slot="button"
          aria-label={t.common.back}
          onClick={changeNumber}
          className={cn(
            control,
            'flex size-11 items-center justify-center rounded-full border border-border-strong',
          )}
        >
          <ChevronLeft aria-hidden="true" className="size-5" />
        </button>
        <div className="flex flex-col gap-2">
          <div className="flex size-14 items-center justify-center rounded-[18px] bg-primary/12 text-primary">
            <Smartphone aria-hidden="true" className="size-7" />
          </div>
          <h1 className="mt-3 font-sans text-[26px] font-semibold text-heading">
            {t.auth.enterCode}
          </h1>
          <div className="text-base leading-[1.6]! text-muted-foreground">
            <p role="status">{resent ? t.auth.codeResent : t.auth.codeSent}</p>
            <p className="text-foreground">{localNumber(e164)}</p>
          </div>
        </div>
        <div className="flex flex-col gap-2.5">
          <label htmlFor="code" className="text-sm font-medium">
            {t.auth.codeLabel}
          </label>
          <CodeInput id="code" value={code} onChange={setCode} bangla={locale === 'bn'} />
          {error && <FormError>{error}</FormError>}
        </div>
        <Button type="submit" disabled={verifying}>
          <Check aria-hidden="true" />
          {verifying ? t.auth.verifying : t.auth.verify}
        </Button>
        <div className="flex justify-between gap-4">
          <button
            type="button"
            data-slot="button"
            onClick={resend}
            disabled={sending}
            className={cn(textButton, 'text-muted-foreground disabled:opacity-50')}
          >
            <RefreshCw aria-hidden="true" className="size-[18px]" />
            {t.auth.resendCode}
          </button>
          <button
            type="button"
            data-slot="button"
            onClick={changeNumber}
            className={cn(textButton, 'text-primary')}
          >
            {t.auth.changeNumber}
          </button>
        </div>
      </form>
    );
  }

  return (
    <form onSubmit={submitPhone} className="flex flex-col gap-3.5">
      <label htmlFor="phone" className="text-sm font-medium">
        {t.auth.phoneLabel}
      </label>
      <IconInput
        icon={Smartphone}
        id="phone"
        type="tel"
        autoComplete="tel"
        placeholder={t.auth.phonePlaceholder}
        required
        value={phone}
        onChange={(e) => setPhone(e.target.value)}
      />
      {error && <FormError>{error}</FormError>}
      <Button type="submit" disabled={sending}>
        {sending ? (
          t.auth.sendingCode
        ) : (
          <>
            {t.auth.sendCode}
            <ArrowRight aria-hidden="true" />
          </>
        )}
      </Button>
    </form>
  );
}
