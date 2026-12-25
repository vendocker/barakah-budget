'use client';

import { type KeyboardEvent, useEffect, useRef, useState } from 'react';
import { BrandLogo } from './brand';
import { useI18n } from './i18n/client';
import { isLocale, type Locale, LOCALE_STORAGE_KEY } from './i18n/config';

const DISMISSED_KEY = 'barakah_lang_dismissed';

function readStorage(storage: 'localStorage' | 'sessionStorage', key: string): string | null {
  try {
    return window[storage].getItem(key);
  } catch {
    return null;
  }
}

/**
 * First-visit language choice. Rendered open by the server when no language cookie exists, so it
 * appears with the page (no flash). Restores a choice kept in localStorage if the cookie was lost.
 */
export function LanguageModal({
  initialOpen,
  unoptimizedLogo = false,
}: {
  initialOpen: boolean;
  unoptimizedLogo?: boolean;
}) {
  const { setLocale, picked } = useI18n();
  const [asking, setOpen] = useState(initialOpen);
  // Signing in brings the language of the profile, and with it the answer.
  const open = asking && !picked;
  const dialogRef = useRef<HTMLDivElement>(null);

  // Cookie gone but the browser remembers: restore quietly. Dismissed this session: stay closed.
  useEffect(() => {
    if (!initialOpen) return;
    const frame = requestAnimationFrame(() => {
      const saved = readStorage('localStorage', LOCALE_STORAGE_KEY);
      if (isLocale(saved)) {
        setLocale(saved);
        setOpen(false);
      } else if (readStorage('sessionStorage', DISMISSED_KEY)) {
        setOpen(false);
      }
    });
    return () => cancelAnimationFrame(frame);
  }, [initialOpen, setLocale]);

  // While open: everything else is inert, the page doesn't scroll, focus starts on English.
  useEffect(() => {
    if (!open) return;
    const others = [...document.body.children].filter(
      (el): el is HTMLElement => el instanceof HTMLElement && !el.contains(dialogRef.current),
    );
    others.forEach((el) => (el.inert = true));
    const overflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    dialogRef.current?.querySelector<HTMLButtonElement>('button')?.focus();
    return () => {
      others.forEach((el) => (el.inert = false));
      document.body.style.overflow = overflow;
    };
  }, [open]);

  if (!open) return null;

  const choose = (locale: Locale) => {
    setLocale(locale);
    setOpen(false);
  };

  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.key === 'Escape') {
      // Keep the current language for this visit; ask again next time.
      try {
        window.sessionStorage.setItem(DISMISSED_KEY, '1');
      } catch {
        // ignore
      }
      setOpen(false);
      return;
    }
    if (e.key !== 'Tab') return;
    const buttons = [...(dialogRef.current?.querySelectorAll<HTMLButtonElement>('button') ?? [])];
    const first = buttons[0];
    const last = buttons[buttons.length - 1];
    if (e.shiftKey && document.activeElement === first) {
      e.preventDefault();
      last?.focus();
    } else if (!e.shiftKey && document.activeElement === last) {
      e.preventDefault();
      first?.focus();
    }
  };

  return (
    <div className="lang-overlay">
      <div
        ref={dialogRef}
        className="lang-dialog card"
        role="dialog"
        aria-modal="true"
        aria-labelledby="lang-dialog-title"
        aria-describedby="lang-dialog-hint"
        onKeyDown={onKeyDown}
      >
        <BrandLogo size={64} decorative unoptimized={unoptimizedLogo} />
        <div className="stack-sm">
          <h2 id="lang-dialog-title">
            <span lang="en">Choose your language</span>
            <span className="lang-dialog-bn" lang="bn">
              আপনার ভাষা নির্বাচন করুন
            </span>
          </h2>
        </div>
        <div className="lang-options">
          <button type="button" lang="en" className="lang-option" onClick={() => choose('en')}>
            <span className="lang-option-name">English</span>
            <span className="lang-option-sub">Continue in English</span>
          </button>
          <button type="button" lang="bn" className="lang-option" onClick={() => choose('bn')}>
            <span className="lang-option-name">বাংলা</span>
            <span className="lang-option-sub">বাংলায় চালিয়ে যান</span>
          </button>
        </div>
        <p id="lang-dialog-hint" className="faint lang-dialog-hint">
          <span lang="en">You can change this any time from the top bar.</span>{' '}
          <span lang="bn">উপরের বার থেকে যেকোনো সময় বদলাতে পারবেন।</span>
        </p>
      </div>
    </div>
  );
}
