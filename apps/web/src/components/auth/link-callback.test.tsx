// @vitest-environment jsdom
import { I18nProvider } from '@barakah/ui/i18n/client';
import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { StrictMode } from 'react';
import { afterEach, expect, it, vi } from 'vitest';
import { LinkCallback } from './link-callback';
import { verifyEmailLink } from './sign-in-actions';

const router = vi.hoisted(() => ({ replace: vi.fn(), refresh: vi.fn() }));
vi.mock('next/navigation', () => ({ useRouter: () => router }));
vi.mock('./sign-in-actions', () => ({ verifyEmailLink: vi.fn() }));

const signedIn = { ok: true, data: { next: '/invite/abc' } } as never;

const show = (token?: string) =>
  render(
    <StrictMode>
      <I18nProvider locale="en">
        <LinkCallback token={token} />
      </I18nProvider>
    </StrictMode>,
  );

afterEach(() => {
  cleanup();
  vi.resetAllMocks();
});

it('uses the link once, also when React runs effects twice, then goes on', async () => {
  vi.mocked(verifyEmailLink).mockResolvedValue(signedIn);
  show('good');
  expect(screen.getByRole('status').textContent).toBe('Loading…');
  await vi.waitFor(() => expect(router.replace).toHaveBeenCalledWith('/invite/abc'));
  expect(verifyEmailLink).toHaveBeenCalledTimes(1);
  expect(verifyEmailLink).toHaveBeenCalledWith('good');
});

it('a dead link leads back to the sign-in page', async () => {
  vi.mocked(verifyEmailLink).mockResolvedValue({
    ok: false,
    status: 400,
    message: 'x',
    code: 'link_invalid',
  });
  show('used');
  expect((await screen.findByRole('alert')).textContent).toBe(
    'This link no longer works. Ask for a new sign-in link.',
  );
  expect(screen.getByRole('link').getAttribute('href')).toBe('/signin');
  expect(router.replace).not.toHaveBeenCalled();
});

it('an address without a token is a dead link', async () => {
  show();
  expect((await screen.findByRole('alert')).textContent).toContain('no longer works');
  expect(verifyEmailLink).not.toHaveBeenCalled();
});

it('a connection problem can be tried again: the link is still good', async () => {
  vi.mocked(verifyEmailLink)
    .mockResolvedValueOnce({ ok: false, status: 0, message: 'x' })
    .mockResolvedValueOnce(signedIn);
  show('offline');
  expect((await screen.findByRole('alert')).textContent).toContain('couldn’t reach');
  await userEvent.click(screen.getByRole('button', { name: 'Try again' }));
  await vi.waitFor(() => expect(router.replace).toHaveBeenCalledWith('/invite/abc'));
});
