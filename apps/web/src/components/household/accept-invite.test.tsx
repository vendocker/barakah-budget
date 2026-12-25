// @vitest-environment jsdom
import { I18nProvider } from '@barakah/ui/i18n/client';
import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { StrictMode } from 'react';
import { afterEach, expect, it, vi } from 'vitest';
import { acceptInvite } from '../../lib/household-actions';
import { AcceptInvite } from './accept-invite';

const router = vi.hoisted(() => ({ replace: vi.fn(), refresh: vi.fn() }));
vi.mock('next/navigation', () => ({ useRouter: () => router }));
vi.mock('../../lib/household-actions', () => ({ acceptInvite: vi.fn() }));

const show = () =>
  render(
    <StrictMode>
      <I18nProvider locale="bn">
        <AcceptInvite token="tok" />
      </I18nProvider>
    </StrictMode>,
  );

afterEach(() => {
  cleanup();
  vi.resetAllMocks();
});

it('accepts the token once and opens the household, replacing the invite address', async () => {
  vi.mocked(acceptInvite).mockResolvedValue({ ok: true });
  show();
  expect(screen.getByRole('status').textContent).toBe('লোড হচ্ছে…');
  await vi.waitFor(() => expect(router.replace).toHaveBeenCalledWith('/ledger/household'));
  expect(acceptInvite).toHaveBeenCalledTimes(1);
  expect(acceptInvite).toHaveBeenCalledWith('tok');
});

it('explains an invalid or used invite kindly, with a way home', async () => {
  vi.mocked(acceptInvite).mockResolvedValue({ ok: false, code: 'invalid_invite' });
  show();
  expect((await screen.findByRole('alert')).textContent).toContain('এই লিংকটি আর কাজ করছে না');
  expect(screen.getByRole('heading', { name: 'যোগ দেওয়া গেল না' })).toBeTruthy();
  expect(screen.getByRole('link', { name: 'শুরুর পাতায় যান' }).getAttribute('href')).toBe('/');
  expect(screen.queryByRole('button', { name: 'আবার চেষ্টা করুন' })).toBeNull();
});

it('says so when the server cannot be reached', async () => {
  vi.mocked(acceptInvite).mockRejectedValue(new Error('offline'));
  show();
  expect((await screen.findByRole('alert')).textContent).toContain('একটু পরে আবার চেষ্টা করুন');

  vi.mocked(acceptInvite).mockResolvedValue({ ok: true });
  await userEvent.click(screen.getByRole('button', { name: 'আবার চেষ্টা করুন' }));
  await vi.waitFor(() => expect(router.replace).toHaveBeenCalledWith('/ledger/household'));
});
