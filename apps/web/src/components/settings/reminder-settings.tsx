'use client';

import { LAST_REMINDER_TIME, type ReminderSettings as Settings } from '@barakah/shared';
import { Button } from '@barakah/ui/components/ui/button';
import { Input } from '@barakah/ui/components/ui/input';
import { Switch } from '@barakah/ui/components/ui/switch';
import { useI18n } from '@barakah/ui/i18n/client';
import { cn } from '@barakah/ui/lib/utils';
import {
  Bell,
  ChevronLeft,
  Clock,
  Globe,
  Info,
  type LucideIcon,
  Mail,
  Smartphone,
} from 'lucide-react';
import Link from 'next/link';
import { type ReactNode, useEffect, useId, useRef, useState, useTransition } from 'react';
import { keepPushSubscription, pushBlocker, subscribePush, unsubscribePush } from '../../lib/push';
import { saveReminderSettings } from '../../lib/reminder-actions';
import { snapReminderTime, timezoneOptions } from '../../lib/reminders';
import { FormError } from '../auth/parts';
import { Select } from '../savings/parts';
import { control } from '../shell/styles';

/** What only the browser knows; null until it was asked. */
type Device = { blocker: ReturnType<typeof pushBlocker>; subscribed: boolean; zones: string[] };

/** The daily reminder screen (Reminders.html). */
export function ReminderSettings({
  initial,
  email,
  vapidPublicKey,
}: {
  initial: Settings;
  /** Null for someone who signed in by phone: they are not offered email. */
  email: string | null;
  /** Null when this server cannot send pushes: push is not offered. */
  vapidPublicKey: string | null;
}) {
  const { t } = useI18n();
  const id = useId();
  const [form, setForm] = useState(initial);
  const [device, setDevice] = useState<Device | null>(null);
  const [busy, startTransition] = useTransition();
  const changes = useRef(0);
  const [notice, setNotice] = useState<'saved' | 'failed' | 'pushFailed'>();

  useEffect(() => {
    let left = false;
    const subscribed = initial.reminderPush ? keepPushSubscription() : Promise.resolve(false);
    void subscribed.then((subscribed) => {
      if (left) return;
      setDevice({ blocker: pushBlocker(), subscribed, zones: timezoneOptions(initial.timezone) });
    });
    return () => {
      left = true;
    };
  }, [initial.timezone, initial.reminderPush]);

  const off = !form.remindersEnabled;
  // Another phone may have it on while this one was never asked, or signed out since.
  const pushOn = form.reminderPush && device?.subscribed === true;

  function change(changed: Partial<Settings>) {
    changes.current++;
    setNotice(undefined);
    setForm((f) => ({ ...f, ...changed }));
  }

  /** Runs one at a time; `busy` meanwhile. */
  function run(work: () => Promise<typeof notice>) {
    if (busy) return;
    setNotice(undefined);
    startTransition(async () => {
      const outcome = await work().catch(() => 'failed' as const);
      startTransition(() => setNotice(outcome));
    });
  }

  function save() {
    const { reminderPush: _, ...rest } = {
      ...form,
      reminderTime: snapReminderTime(form.reminderTime),
    };
    setForm((f) => ({ ...f, reminderTime: rest.reminderTime }));
    const saving = changes.current;
    run(async () => {
      if (!(await saveReminderSettings(rest)).ok) return 'failed';
      // What they changed meanwhile is not saved yet.
      return changes.current === saving ? 'saved' : undefined;
    });
  }

  /**
   * Saved at once: it goes together with what this browser allowed. Off is off for this browser only,
   * so the profile keeps `reminderPush` for the others; without any, no push is sent.
   */
  function togglePush(on: boolean) {
    run(async () => {
      if (on) {
        try {
          await subscribePush(vapidPublicKey as string);
        } catch {
          return 'pushFailed';
        }
        if (!(await saveReminderSettings({ reminderPush: true })).ok) return 'failed';
        setForm((f) => ({ ...f, reminderPush: true }));
      } else {
        await unsubscribePush();
      }
      setDevice((d) => d && { ...d, subscribed: on });
      return undefined;
    });
  }

  return (
    <div className="flex min-h-dvh flex-col">
      <header className="flex items-center gap-2 px-4 py-3">
        <Link
          href="/"
          data-slot="button"
          aria-label={t.common.back}
          className={cn(
            control,
            'flex size-11 shrink-0 items-center justify-center rounded-full text-foreground hover:text-foreground',
          )}
        >
          <ChevronLeft aria-hidden="true" className="size-5" />
        </Link>
        <h1 className="font-sans text-lg font-semibold">{t.reminders.title}</h1>
      </header>
      <main id="main" className="flex flex-1 flex-col gap-4 px-4 pt-1 pb-6">
        <p className="text-[15px] leading-[1.6]! text-muted-foreground">{t.reminders.intro}</p>

        <Card>
          <Row icon={Bell} primary label={t.reminders.enabled} htmlFor={`${id}-enabled`}>
            <Switch
              id={`${id}-enabled`}
              checked={form.remindersEnabled}
              onCheckedChange={(remindersEnabled) => change({ remindersEnabled })}
            />
          </Row>
          <Row icon={Clock} label={t.reminders.time} htmlFor={`${id}-time`}>
            <Input
              id={`${id}-time`}
              type="time"
              step={300}
              max={LAST_REMINDER_TIME}
              value={form.reminderTime}
              disabled={off}
              onChange={(e) => e.target.value && change({ reminderTime: e.target.value })}
              onBlur={() =>
                setForm((f) => ({ ...f, reminderTime: snapReminderTime(f.reminderTime) }))
              }
              className="min-h-11 w-auto font-semibold"
            />
          </Row>
          <Row icon={Globe} label={t.reminders.timezone} htmlFor={`${id}-timezone`}>
            <Select
              id={`${id}-timezone`}
              value={form.timezone}
              disabled={off}
              onChange={(e) => change({ timezone: e.target.value })}
              className="min-h-11 w-[170px] disabled:opacity-50"
            >
              {(device?.zones ?? [form.timezone]).map((zone) => (
                <option key={zone}>{zone}</option>
              ))}
            </Select>
          </Row>
        </Card>

        {(vapidPublicKey || email) && (
          <>
            <h2 className="px-1 font-sans text-sm font-medium">{t.reminders.where}</h2>
            <Card>
              {vapidPublicKey && (
                <Row
                  icon={Smartphone}
                  label={t.reminders.push}
                  htmlFor={`${id}-push`}
                  detail={pushOn && t.reminders.pushOn}
                >
                  <Switch
                    id={`${id}-push`}
                    checked={pushOn}
                    disabled={off || !device || device.blocker !== null}
                    aria-disabled={busy}
                    aria-describedby={device?.blocker ? `${id}-blocker` : undefined}
                    onCheckedChange={togglePush}
                  />
                </Row>
              )}
              {email && (
                <Row icon={Mail} label={t.reminders.email} htmlFor={`${id}-email`} detail={email}>
                  <Switch
                    id={`${id}-email`}
                    checked={form.reminderEmail}
                    disabled={off}
                    aria-describedby={`${id}-email-detail`}
                    onCheckedChange={(reminderEmail) => change({ reminderEmail })}
                  />
                </Row>
              )}
            </Card>
          </>
        )}
        {notice === 'pushFailed' && <FormError>{t.reminders.pushFailed}</FormError>}

        <Button
          variant="outline"
          aria-disabled={busy}
          onClick={save}
          className="min-h-12 text-[15px] aria-disabled:opacity-50"
        >
          {t.reminders.save}
        </Button>
        {notice === 'failed' && <FormError>{t.errors.generic}</FormError>}
        {notice === 'saved' && (
          <p role="status" className="px-1 text-sm">
            {t.reminders.saved}
          </p>
        )}

        {vapidPublicKey && device?.blocker && (
          <p
            id={`${id}-blocker`}
            className="flex gap-2.5 rounded-[14px] border border-solid border-border p-3.5 text-sm leading-[1.6]! text-muted-foreground"
          >
            <Info aria-hidden="true" className="size-5 shrink-0 text-savings" />
            {t.reminders.blocker[device.blocker]}
          </p>
        )}
      </main>
    </div>
  );
}

function Card({ children }: { children: ReactNode }) {
  return (
    <div className="overflow-hidden rounded-2xl border border-solid border-border bg-card">
      {children}
    </div>
  );
}

/** A setting: what it is on the left, its control on the right. */
function Row({
  icon: Icon,
  primary,
  label,
  htmlFor,
  detail,
  children,
}: {
  icon: LucideIcon;
  primary?: boolean;
  label: string;
  htmlFor: string;
  detail?: string | false;
  children: ReactNode;
}) {
  return (
    <div className="flex items-center gap-3 border-0 border-t border-solid border-border p-3.5 text-[15px] first:border-t-0">
      <Icon
        aria-hidden="true"
        className={cn('size-5 shrink-0', primary ? 'text-primary' : 'text-muted-foreground')}
      />
      <div className="min-w-0 flex-1">
        <label htmlFor={htmlFor}>{label}</label>
        {detail && (
          <p id={`${htmlFor}-detail`} className="truncate text-[13px] text-muted-foreground">
            {detail}
          </p>
        )}
      </div>
      {children}
    </div>
  );
}
