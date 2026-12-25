// @vitest-environment jsdom
import { I18nProvider } from '@barakah/ui/i18n/client';
import { LanguageModal } from '@barakah/ui/language-modal';
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { SavedLocale } from './saved-locale';

const router = vi.hoisted(() => ({ refresh: vi.fn() }));
vi.mock('next/navigation', () => ({ useRouter: () => router }));

const forget = () => {
  document.cookie = 'barakah_lang=; path=/; max-age=0';
  localStorage.clear();
};
beforeEach(forget);
afterEach(() => {
  cleanup();
  forget();
  vi.resetAllMocks();
});

const show = (saved?: 'en' | 'bn', ask = true) => (
  <I18nProvider locale="en">
    {saved && <SavedLocale saved={saved} />}
    <LanguageModal initialOpen={ask} />
  </I18nProvider>
);

it.each(['en', 'bn'] as const)(
  'stops asking for the language once they are signed in and it is known (%s)',
  (saved) => {
    // A sign-in link opened on a new device: asked first, signed in a moment later.
    const { rerender } = render(show());
    expect(screen.getByRole('dialog')).toBeTruthy();
    rerender(show(saved));
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(document.cookie).toContain(`barakah_lang=${saved}`);
    expect(document.body.style.overflow).toBe('');
  },
);

it('does nothing when this device already has the saved language', () => {
  document.cookie = 'barakah_lang=en; path=/';
  render(show('en', false));
  expect(router.refresh).not.toHaveBeenCalled();
});
