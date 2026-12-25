// @vitest-environment jsdom
import { I18nProvider } from '@barakah/ui/i18n/client';
import type { Locale } from '@barakah/ui/i18n/config';
import { bn } from '@barakah/ui/i18n/dictionaries';
import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { SignIn, type SignInProps } from './sign-in';
import { sendEmailLink, sendPhoneCode } from './sign-in-actions';

vi.mock('next/navigation', () => ({
  useRouter: () => ({ replace: vi.fn(), refresh: vi.fn() }),
}));
vi.mock('./sign-in-actions', () => ({
  sendEmailLink: vi.fn(),
  sendPhoneCode: vi.fn(),
  verifyPhoneCode: vi.fn(),
}));

const OK = { ok: true, data: null } as const;
const failed = (status: number, code?: string) =>
  ({ ok: false, status, message: 'No', code }) as const;

function show(props: Partial<SignInProps> = {}, locale: Locale = 'bn') {
  render(
    <I18nProvider locale={locale}>
      <SignIn apiUrl="https://b.example/api" authMode="email" googleEnabled next="/" {...props} />
    </I18nProvider>,
  );
}
const google = () => screen.queryByRole('link', { name: /Google/ });

beforeEach(() => vi.mocked(sendEmailLink).mockResolvedValue(OK));
afterEach(() => {
  cleanup();
  vi.resetAllMocks();
});

describe('SignIn', () => {
  it('shows the email form by default', () => {
    show();
    expect(screen.getByLabelText(/ইমেইল/)).toBeTruthy();
    expect(screen.queryByLabelText(/ফোন নম্বর/)).toBeNull();
  });

  it('shows the phone form when the mode is "phone"', () => {
    show({ authMode: 'phone' });
    expect(screen.getByLabelText(/ফোন নম্বর/)).toBeTruthy();
    expect(screen.queryByLabelText(/ইমেইল/)).toBeNull();
  });

  it('offers Google in both modes, taking the destination and the language along', () => {
    for (const authMode of ['email', 'phone'] as const) {
      show({ authMode, next: '/invite/abc?x=1' });
      expect(google()?.getAttribute('href')).toBe(
        'https://b.example/api/auth/google/start?next=%2Finvite%2Fabc%3Fx%3D1&locale=bn',
      );
      cleanup();
    }
  });

  it('hides Google when it is not set up', () => {
    show({ googleEnabled: false });
    expect(google()).toBeNull();
    expect(screen.queryByText('অথবা')).toBeNull();
  });

  it('says so when Google sign-in failed', () => {
    show({ googleError: 'google' });
    expect(screen.getByRole('alert').textContent).toBe('Google দিয়ে ঢোকা গেল না। আবার চেষ্টা করুন।');
  });

  it('points to the other way in when the address has an account already', () => {
    show({ googleError: 'google_email' });
    expect(screen.getByRole('alert').textContent).toBe(bn.auth.googleEmailTaken);
  });

  it('links to the privacy page', () => {
    show();
    expect(screen.getByRole('link', { name: 'গোপনীয়তা' }).getAttribute('href')).toBe('/privacy');
  });

  it('gives the code step the whole screen', async () => {
    vi.mocked(sendPhoneCode).mockResolvedValue(OK);
    show({ authMode: 'phone' });
    await userEvent.type(screen.getByLabelText(/ফোন নম্বর/), '01712345678');
    await userEvent.click(screen.getByRole('button', { name: /কোড পাঠান/ }));
    await screen.findByLabelText(/^কোড$/);
    expect(google()).toBeNull();
    await userEvent.click(screen.getByRole('button', { name: 'পেছনে' }));
    expect(google()).toBeTruthy();
  });
});

describe('EmailForm', () => {
  const send = async (email: string) => {
    await userEvent.type(screen.getByLabelText(/Email/), email);
    await userEvent.click(screen.getByRole('button', { name: /sign-in link/ }));
  };

  it('sends the address, destination and language, then says to check the mail', async () => {
    show({ next: '/invite/abc' }, 'en');
    await send(' a@b.co ');
    expect(sendEmailLink).toHaveBeenCalledWith('a@b.co', '/invite/abc', 'en');
    expect((await screen.findByRole('status')).textContent).toContain(
      'I sent a link to your email',
    );
    expect(screen.queryByLabelText(/Email/)).toBeNull();
  });

  it('keeps the form and says so when the link could not be sent', async () => {
    vi.mocked(sendEmailLink).mockResolvedValue(failed(500));
    show({}, 'en');
    await send('a@b.co');
    expect((await screen.findByRole('alert')).textContent).toContain("Couldn't send the link");
    expect(screen.getByLabelText<HTMLInputElement>(/Email/).value).toBe('a@b.co');
  });

  it('asks to wait after too many tries', async () => {
    vi.mocked(sendEmailLink).mockResolvedValue(failed(429));
    show({}, 'en');
    await send('a@b.co');
    expect((await screen.findByRole('alert')).textContent).toContain('Too many attempts');
  });

  it('points to the links already sent when the address got too many', async () => {
    vi.mocked(sendEmailLink).mockResolvedValue(failed(429, 'too_many_links'));
    show({}, 'en');
    await send('a@b.co');
    expect((await screen.findByRole('alert')).textContent).toContain('already sent several links');
  });
});
