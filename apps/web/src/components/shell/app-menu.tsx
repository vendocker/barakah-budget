'use client';

import type { AuthUser, LedgerSummary } from '@barakah/shared';
import { useI18n } from '@barakah/ui/i18n/client';
import type { Locale } from '@barakah/ui/i18n/config';
import { cn } from '@barakah/ui/lib/utils';
import { Bell, Globe, LogOut, Menu, Moon, Shield, Sun, Users } from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { type ReactNode, useLayoutEffect, useRef, useState } from 'react';
import { initial } from '../../lib/initial';
import { type Theme, themeCookieString } from '../../lib/theme';
import { LedgerList } from './ledger-list';
import { ledgerTarget, saveLocale, signOut } from './menu-actions';
import { menuRow } from './menu-row';
import { control } from './styles';
import { useViewedMonth } from './use-viewed-month';

interface MenuProps {
  me: AuthUser;
  ledgers: LedgerSummary[];
  currentId: string;
  theme: Theme;
  /** The first month of the ledger on screen. */
  earliest: string | null;
}

/** The menu button and the drawer it opens. */
export function AppMenu(props: MenuProps) {
  const { t } = useI18n();
  const [open, setOpen] = useState(false);
  return (
    <>
      <button
        type="button"
        data-slot="button"
        aria-label={t.ledger.menu}
        aria-haspopup="dialog"
        onClick={() => setOpen(true)}
        className={cn(
          control,
          'flex size-11 shrink-0 items-center justify-center rounded-full text-foreground',
        )}
      >
        <Menu aria-hidden="true" className="size-5" />
      </button>
      {open && <Drawer {...props} onClose={() => setOpen(false)} />}
    </>
  );
}

function Drawer({
  me,
  ledgers,
  currentId,
  theme,
  earliest,
  onClose,
}: MenuProps & { onClose: () => void }) {
  const { t, locale, setLocale } = useI18n();
  const router = useRouter();
  const { search } = useViewedMonth(me.timezone, earliest);
  const ref = useRef<HTMLDialogElement>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();
  const [shownTheme, setShownTheme] = useState(theme);

  // The browser's own modal keeps focus inside, closes on Escape and gives focus back on close().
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

  async function openLedger(ledger: LedgerSummary) {
    setBusy(true);
    setError(undefined);
    const target = await ledgerTarget(ledger, search);
    if (!target) {
      setBusy(false);
      setError(t.common.loadFailed);
      return;
    }
    router.push(target);
    onClose();
  }

  async function chooseLocale(next: Locale) {
    if (next === locale) return;
    setBusy(true);
    setError(undefined);
    // Saved first: the profile's language wins, so an unsaved one would be gone on the next visit.
    if (await saveLocale(next)) setLocale(next);
    else setError(t.shell.languageFailed);
    setBusy(false);
  }

  function chooseTheme(next: Theme) {
    document.cookie = themeCookieString(next, { secure: window.location.protocol === 'https:' });
    document.documentElement.classList.toggle('light', next === 'light');
    setShownTheme(next);
    router.refresh();
  }

  async function leave() {
    setBusy(true);
    setError(undefined);
    if (!(await signOut())) {
      setBusy(false);
      setError(t.auth.signOutFailed);
      return;
    }
    router.replace('/signin');
    router.refresh();
  }

  return (
    <dialog
      ref={ref}
      aria-modal="true"
      aria-label={t.ledger.menu}
      // Already open here means React's development remount.
      onClose={(e) => !e.currentTarget.open && onClose()}
      onClick={(e) => e.target === e.currentTarget && onClose()}
      className="fixed inset-0 m-0 h-full max-h-none w-full max-w-none border-0 bg-transparent p-0 font-sans text-foreground backdrop:bg-black/60"
    >
      <div className="mx-auto flex h-full max-w-[480px]">
        <div className="flex h-full w-[316px] max-w-[85%] flex-col gap-1 overflow-y-auto border-0 border-r border-solid border-border-strong bg-card px-3 pt-4 pb-5">
          <div className="flex items-center gap-3 px-3 pt-2 pb-4">
            <div
              aria-hidden="true"
              className="flex size-11 shrink-0 items-center justify-center rounded-full bg-primary/12 text-lg font-semibold text-primary"
            >
              {initial(me.displayName)}
            </div>
            <div className="min-w-0 flex-1">
              <p className="truncate text-base leading-[1.333]! font-semibold">{me.displayName}</p>
              {me.email && (
                <p className="truncate text-[13px] leading-4! text-muted-foreground">{me.email}</p>
              )}
            </div>
          </div>

          {ledgers.some((l) => l.household) && <Caption>{t.ledger.householdPicker}</Caption>}
          <LedgerList
            ledgers={ledgers}
            currentId={currentId}
            disabled={busy}
            onSelect={openLedger}
          />

          <Caption>{t.shell.settings}</Caption>
          <MembersLink />
          <RemindersLink />
          <div className={menuRow}>
            <Globe aria-hidden="true" className="text-muted-foreground" />
            {t.ledger.language}
            <Segmented
              label={t.ledger.language}
              value={locale}
              disabled={busy}
              onChange={chooseLocale}
              options={[
                { value: 'en', name: 'English', content: <span lang="en">EN</span> },
                { value: 'bn', name: 'বাংলা', content: <span lang="bn">বাংলা</span> },
              ]}
            />
          </div>
          <div className={menuRow}>
            <Moon aria-hidden="true" className="text-muted-foreground" />
            {t.shell.theme}
            <Segmented
              label={t.shell.theme}
              value={shownTheme}
              onChange={chooseTheme}
              options={[
                {
                  value: 'dark',
                  name: t.shell.dark,
                  content: <Moon aria-hidden="true" className="size-4" />,
                },
                {
                  value: 'light',
                  name: t.shell.light,
                  content: <Sun aria-hidden="true" className="size-4" />,
                },
              ]}
            />
          </div>

          <div className="mt-auto flex flex-col gap-1">
            {error && (
              <p role="alert" className="px-3 text-sm text-spending">
                {error}
              </p>
            )}
            <Link
              href="/privacy"
              data-slot="button"
              className={cn(menuRow, 'hover:text-foreground')}
            >
              <Shield aria-hidden="true" className="text-muted-foreground" />
              {t.privacy.title}
            </Link>
            <button
              type="button"
              data-slot="button"
              aria-disabled={busy}
              onClick={() => !busy && leave()}
              className={cn(menuRow, 'text-spending')}
            >
              <LogOut aria-hidden="true" />
              {t.auth.signOut}
            </button>
          </div>
        </div>
        <button
          type="button"
          data-slot="button"
          aria-label={t.shell.closeMenu}
          onClick={onClose}
          className={cn(control, 'flex-1 focus-visible:-outline-offset-4')}
        />
      </div>
    </dialog>
  );
}

export function MembersLink() {
  const { t } = useI18n();
  return (
    <Link
      href="/settings/household"
      data-slot="button"
      className={cn(menuRow, 'hover:text-foreground')}
    >
      <Users aria-hidden="true" className="text-muted-foreground" />
      {t.ledger.settings}
    </Link>
  );
}

export function RemindersLink() {
  const { t } = useI18n();
  return (
    <Link
      href="/settings/reminders"
      data-slot="button"
      className={cn(menuRow, 'hover:text-foreground')}
    >
      <Bell aria-hidden="true" className="text-muted-foreground" />
      {t.ledger.reminders}
    </Link>
  );
}

function Caption({ children }: { children: ReactNode }) {
  return <p className="px-3 pt-3 pb-1 text-xs leading-4! text-placeholder">{children}</p>;
}

/** Two or more choices in a pill; the chosen one is filled. */
function Segmented<T extends string>({
  label,
  value,
  options,
  disabled,
  onChange,
}: {
  label: string;
  value: T;
  options: { value: T; name: string; content: ReactNode }[];
  disabled?: boolean;
  onChange: (value: T) => void;
}) {
  return (
    <div
      role="group"
      aria-label={label}
      className="ms-auto flex rounded-full border border-solid border-border bg-background p-[3px]"
    >
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          data-slot="button"
          aria-label={o.name}
          aria-pressed={o.value === value}
          // Not `disabled`: the button just pressed would lose the focus.
          aria-disabled={disabled}
          onClick={() => !disabled && onChange(o.value)}
          className={cn(
            control,
            // The pseudo-element makes the 32px button a 48px high touch target.
            'relative flex min-h-8 min-w-11 items-center justify-center rounded-full px-2.5 text-[13px] font-medium after:absolute after:-inset-y-2 after:inset-x-0',
            o.value === value ? 'bg-primary text-primary-foreground' : 'text-muted-foreground',
          )}
        >
          {o.content}
        </button>
      ))}
    </div>
  );
}
