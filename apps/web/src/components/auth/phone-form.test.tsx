// @vitest-environment jsdom
// Ported from dev-taki src/features/auth/PhoneForm.test.tsx; the last three cases are new.
import { bn } from '@barakah/ui/i18n/dictionaries';
import { I18nProvider } from '@barakah/ui/i18n/client';
import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { PhoneForm } from './phone-form';
import { sendPhoneCode, verifyPhoneCode } from './sign-in-actions';

const router = vi.hoisted(() => ({ replace: vi.fn(), refresh: vi.fn() }));
vi.mock('next/navigation', () => ({ useRouter: () => router }));
vi.mock('./sign-in-actions', () => ({ sendPhoneCode: vi.fn(), verifyPhoneCode: vi.fn() }));

const OK = { ok: true, data: null } as const;
const failed = (status = 400, code?: string) =>
  ({ ok: false, status, message: 'No', code }) as const;

const phoneInput = () => screen.getByLabelText(/ফোন নম্বর/);
const codeInput = () => screen.getByLabelText<HTMLInputElement>(/^কোড$/);
const press = (name: RegExp) => userEvent.click(screen.getByRole('button', { name }));

async function toCodeStep(phone = '01712345678') {
  await userEvent.type(phoneInput(), phone);
  await press(/কোড পাঠান/);
  await screen.findByLabelText(/^কোড$/);
}

beforeEach(() => {
  vi.mocked(sendPhoneCode).mockResolvedValue(OK);
  render(
    <I18nProvider locale="bn">
      <PhoneForm next="/invite/abc" />
    </I18nProvider>,
  );
});
afterEach(() => {
  cleanup();
  vi.resetAllMocks();
});

describe('PhoneForm', () => {
  it('shows an error and never sends a code for an invalid number', async () => {
    await userEvent.type(phoneInput(), '12345');
    await press(/কোড পাঠান/);
    expect((await screen.findByRole('alert')).textContent).toContain('সঠিক বাংলাদেশি মোবাইল নম্বর');
    expect(sendPhoneCode).not.toHaveBeenCalled();
  });

  it('sends the code for a valid number and advances to the code step', async () => {
    await toCodeStep();
    expect(sendPhoneCode).toHaveBeenCalledWith('+8801712345678');
    expect(screen.getByText(/একটি কোড পাঠিয়েছি/)).toBeTruthy();
  });

  it('shows an error and stays on the code step when verification fails', async () => {
    vi.mocked(verifyPhoneCode).mockResolvedValue(failed());
    await toCodeStep();
    await userEvent.type(codeInput(), '000000');
    await press(/যাচাই করুন/);
    expect((await screen.findByRole('alert')).textContent).toContain('কোডটি মিলছে না');
    expect(codeInput()).toBeTruthy();
    expect(router.replace).not.toHaveBeenCalled();
  });

  it('change number returns to the phone step', async () => {
    await toCodeStep();
    await press(/নম্বর পরিবর্তন/);
    expect(phoneInput()).toBeTruthy();
  });

  it('resend sends again without leaving the code step', async () => {
    await toCodeStep();
    await press(/আবার কোড পাঠান/);
    expect(sendPhoneCode).toHaveBeenCalledTimes(2);
    expect(codeInput()).toBeTruthy();
  });

  it('says that a new code is on its way, and empties the field of the old one', async () => {
    vi.mocked(verifyPhoneCode).mockResolvedValue(failed());
    await toCodeStep();
    await userEvent.type(codeInput(), '000000');
    await press(/যাচাই করুন/);
    await press(/আবার কোড পাঠান/);
    await vi.waitFor(() =>
      expect(screen.getByRole('status').textContent).toBe('নতুন একটি কোড পাঠিয়েছি।'),
    );
    expect(codeInput().value).toBe('');
    expect(screen.queryByRole('alert')).toBeNull();

    vi.mocked(sendPhoneCode).mockResolvedValueOnce(failed(500));
    await press(/আবার কোড পাঠান/);
    expect(await screen.findByRole('alert')).toBeTruthy();
    expect(screen.getByRole('status').textContent).not.toContain('নতুন');
  });

  it('normalizes a code typed in Bangla digits before verifying', async () => {
    vi.mocked(verifyPhoneCode).mockResolvedValue(failed());
    await toCodeStep();
    await userEvent.type(codeInput(), '০০০০০০');
    await press(/যাচাই করুন/);
    expect(verifyPhoneCode).toHaveBeenCalledWith('+8801712345678', '000000', '/invite/abc', 'bn');
  });

  it('shows an error when resend fails, without leaving the code step', async () => {
    await toCodeStep();
    vi.mocked(sendPhoneCode).mockResolvedValueOnce(failed(500));
    await press(/আবার কোড পাঠান/);
    expect((await screen.findByRole('alert')).textContent).toContain('কোড পাঠানো গেল না');
    expect(codeInput()).toBeTruthy();
  });

  it('clears the previous verify error after changing number and sending a new code', async () => {
    vi.mocked(verifyPhoneCode).mockResolvedValue(failed());
    await toCodeStep();
    await userEvent.type(codeInput(), '000000');
    await press(/যাচাই করুন/);
    expect((await screen.findByRole('alert')).textContent).toContain('কোডটি মিলছে না');
    await press(/নম্বর পরিবর্তন/);
    await toCodeStep('01812345678');
    expect(screen.queryByRole('alert')).toBeNull();
    expect(codeInput().value).toBe('');
  });

  it('goes where the API says once the code is right', async () => {
    vi.mocked(verifyPhoneCode).mockResolvedValue({
      ok: true,
      data: { next: '/invite/abc' },
    } as never);
    await toCodeStep();
    await userEvent.type(codeInput(), '123456');
    await press(/যাচাই করুন/);
    await vi.waitFor(() => expect(router.replace).toHaveBeenCalledWith('/invite/abc'));
  });

  it('takes a pasted code with a space in it, and no more than six digits', async () => {
    await toCodeStep();
    await userEvent.click(codeInput());
    await userEvent.paste('123 4567');
    expect(codeInput().value).toBe('123456');
  });

  it('asks to wait after too many tries', async () => {
    vi.mocked(sendPhoneCode).mockResolvedValue(failed(429));
    await userEvent.type(phoneInput(), '01712345678');
    await press(/কোড পাঠান/);
    expect((await screen.findByRole('alert')).textContent).toContain('অনেকবার চেষ্টা');
  });

  it('says how long to wait when the number got too many codes', async () => {
    vi.mocked(sendPhoneCode).mockResolvedValue(failed(429, 'too_many_codes'));
    await userEvent.type(phoneInput(), '01712345678');
    await press(/কোড পাঠান/);
    expect((await screen.findByRole('alert')).textContent).toContain('১০ মিনিট');
  });

  it('goes on to the code when one was sent a moment ago', async () => {
    vi.mocked(sendPhoneCode).mockResolvedValue(failed(429, 'code_just_sent'));
    await toCodeStep();
    expect(screen.queryByRole('alert')).toBeNull();
    await press(/আবার কোড পাঠান/);
    expect((await screen.findByRole('alert')).textContent).toBe(bn.auth.codeJustSent);
  });

  it('does not blame the number when no more codes can be sent today', async () => {
    vi.mocked(sendPhoneCode).mockResolvedValue(failed(503, 'sms_limit_reached'));
    await userEvent.type(phoneInput(), '01712345678');
    await press(/কোড পাঠান/);
    expect((await screen.findByRole('alert')).textContent).toBe(bn.auth.smsLimitReached);
  });

  it('does not blame the code when the server cannot be reached', async () => {
    vi.mocked(verifyPhoneCode).mockResolvedValue(failed(0));
    await toCodeStep();
    await userEvent.type(codeInput(), '123456');
    await press(/যাচাই করুন/);
    expect((await screen.findByRole('alert')).textContent).toBe(bn.errors.unreachable);
  });
});
