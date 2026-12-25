// @vitest-environment jsdom
import { I18nProvider } from '@barakah/ui/i18n/client';
import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createHousehold, skipHousehold } from '../../lib/household-actions';
import { Onboarding } from './onboarding';

const router = vi.hoisted(() => ({ push: vi.fn(), replace: vi.fn(), refresh: vi.fn() }));
vi.mock('next/navigation', () => ({ useRouter: () => router }));
vi.mock('../../lib/household-actions', () => ({
  createHousehold: vi.fn(),
  skipHousehold: vi.fn(),
}));

const show = () =>
  render(
    <I18nProvider locale="bn">
      <Onboarding />
    </I18nProvider>,
  );
const button = (name: string) => screen.getByRole('button', { name });

afterEach(() => {
  cleanup();
  vi.resetAllMocks();
});

describe('Onboarding', () => {
  it('offers to start a household or to join one', () => {
    show();
    expect(screen.getByRole('heading', { name: 'নতুন সংসার শুরু করুন' })).toBeTruthy();
    expect(screen.getByRole('heading', { name: 'আমন্ত্রণ লিংক আছে' })).toBeTruthy();
  });

  it('creates a household with the typed name and opens it', async () => {
    vi.mocked(createHousehold).mockResolvedValue({ ok: true });
    show();
    await userEvent.type(screen.getByLabelText('সংসারের নাম'), 'আমাদের সংসার');
    await userEvent.click(button('সংসার তৈরি করুন'));
    expect(createHousehold).toHaveBeenCalledWith('আমাদের সংসার');
    await vi.waitFor(() => expect(router.replace).toHaveBeenCalledWith('/ledger/household'));
  });

  it('asks for a name before sending', async () => {
    show();
    await userEvent.type(screen.getByLabelText('সংসারের নাম'), '  ');
    await userEvent.click(button('সংসার তৈরি করুন'));
    expect((await screen.findByRole('alert')).textContent).toBe('সংসারের একটা নাম দিন।');
    expect(createHousehold).not.toHaveBeenCalled();
  });

  it('explains an "already a partner" failure kindly', async () => {
    vi.mocked(createHousehold).mockResolvedValue({ ok: false, code: 'already_partner' });
    show();
    await userEvent.type(screen.getByLabelText('সংসারের নাম'), 'ঘর');
    await userEvent.click(button('সংসার তৈরি করুন'));
    expect((await screen.findByRole('alert')).textContent).toContain('সঙ্গী');
    expect(router.replace).not.toHaveBeenCalled();
  });

  it('can be tried again after the connection failed', async () => {
    vi.mocked(createHousehold).mockRejectedValueOnce(new Error('offline'));
    show();
    await userEvent.type(screen.getByLabelText('সংসারের নাম'), 'ঘর');
    await userEvent.click(button('সংসার তৈরি করুন'));
    expect((await screen.findByRole('alert')).textContent).toContain('আবার চেষ্টা করুন');
    expect(button('সংসার তৈরি করুন').hasAttribute('disabled')).toBe(false);
  });

  it('opens the invite of a pasted link', async () => {
    show();
    await userEvent.type(
      screen.getByLabelText('আমন্ত্রণ লিংক'),
      'https://app.example/invite/abc-_1?x=1',
    );
    await userEvent.click(button('যোগ দিন'));
    expect(router.push).toHaveBeenCalledWith('/invite/abc-_1');
  });

  it('lets someone skip to their personal ledger, and remembers it', async () => {
    vi.mocked(skipHousehold).mockResolvedValue();
    show();
    await userEvent.click(button('এখন না, আমার ব্যক্তিগত হিসাব ব্যবহার করব'));
    expect(skipHousehold).toHaveBeenCalled();
    await vi.waitFor(() => expect(router.replace).toHaveBeenCalledWith('/ledger/personal'));
  });
});
