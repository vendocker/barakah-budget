// @vitest-environment jsdom
import { I18nProvider } from '@barakah/ui/i18n/client';
import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { LandingCalculator } from './landing-calculator';

vi.mock('next/navigation', () => ({ useRouter: () => ({ refresh: vi.fn() }) }));

const show = (locale: 'bn' | 'en') =>
  render(
    <I18nProvider locale={locale}>
      <LandingCalculator startUrl="https://app.example.com/signin" />
    </I18nProvider>,
  );
const result = () => screen.getByRole('region').textContent;
const field = (name: string) => screen.getByRole<HTMLInputElement>('textbox', { name });

async function fill(name: string, value: string) {
  await userEvent.clear(field(name));
  if (value) await userEvent.type(field(name), value);
}

afterEach(cleanup);

describe('LandingCalculator', () => {
  it('writes every amount in Bangla on the Bangla page, as the design does', () => {
    show('bn');
    expect(field('এখন হাতে আর ব্যাংকে মোট সঞ্চয়').value).toBe('১,২০,০০০');
    expect(result()).toContain('৮০ দিন');
    expect(result()).toContain('ঘাটতি ৳১,৫০,০০০');
    expect(result()).toContain('এখন মাসে জমছে ৳১০,০০০');
    expect(result()).not.toMatch(/[0-9]/);
  });

  it('groups typed amounts on blur in Bangla and keeps the fractional digits', async () => {
    show('bn');
    const name = 'এখন হাতে আর ব্যাংকে মোট সঞ্চয়';
    await fill(name, '1234567.50');
    const estimate = result();
    await userEvent.tab();
    expect(field(name).value).toBe('১২,৩৪,৫৬৭.৫০');
    expect(result()).toBe(estimate);
    await fill(name, '৯০0০০');
    await userEvent.tab();
    expect(field(name).value).toBe('৯০,০০০');
    expect(result()).toContain('৬০ দিন');
  });

  it('leaves empty and malformed input untouched on blur', async () => {
    show('bn');
    const name = 'মাসে সংসারের খরচ';
    await fill(name, '');
    await userEvent.tab();
    expect(field(name).value).toBe('');
    await fill(name, '12,34');
    await userEvent.tab();
    expect(field(name).value).toBe('12,34');
    expect(field(name).getAttribute('aria-invalid')).toBe('true');
  });

  it('keeps English input unchanged after leaving the field', async () => {
    show('en');
    await fill('Monthly income', '55000.50');
    await userEvent.tab();
    expect(field('Monthly income').value).toBe('55000.50');
  });

  it('shows the Bangla action and free note only for a shortfall', async () => {
    show('bn');
    const action = () => screen.queryByRole('link', { name: 'ঘাটতি কমানো আজই শুরু করুন' });
    expect(action()?.getAttribute('href')).toBe('https://app.example.com/signin');
    expect(result()).toContain('ফ্রি · কার্ড লাগে না');
    await fill('এখন হাতে আর ব্যাংকে মোট সঞ্চয়', '500000');
    expect(action()).toBeNull();
    expect(result()).not.toContain('ফ্রি · কার্ড লাগে না');
  });

  it('takes Bangla digits, with or without commas', async () => {
    show('bn');
    await fill('এখন হাতে আর ব্যাংকে মোট সঞ্চয়', '৯০০০০');
    expect(result()).toContain('৬০ দিন');
    await fill('এখন হাতে আর ব্যাংকে মোট সঞ্চয়', '১,৮০,০০০');
    expect(result()).toContain('১২০ দিন');
  });

  it('follows the language with the example amounts, but keeps what was typed', async () => {
    const { rerender } = show('en');
    expect(field('Savings in hand and bank').value).toBe('120,000');
    await fill('Monthly income', '60000');
    rerender(
      <I18nProvider locale="bn">
        <LandingCalculator startUrl="https://app.example.com/signin" />
      </I18nProvider>,
    );
    expect(field('এখন হাতে আর ব্যাংকে মোট সঞ্চয়').value).toBe('১,২০,০০০');
    expect(field('মাসিক আয়').value).toBe('60000');
  });

  it('does not talk about filling a shortfall that is not there', async () => {
    show('en');
    await fill('Savings in hand and bank', '500000');
    await fill('Monthly income', '40000');
    expect(result()).toContain('Your savings cover the selected period.');
    expect(result()).not.toContain('cannot be filled');
  });

  it('asks for the expenses when they are empty, and says when an amount is wrong', async () => {
    show('en');
    await fill('Monthly household expenses', '');
    expect(result()).toBe('Enter your monthly expenses to see your estimate.');
    await fill('Monthly household expenses', 'abc');
    expect(result()).toBe('Enter valid amounts to see your estimate.');
    expect(field('Monthly household expenses').getAttribute('aria-invalid')).toBe('true');
  });

  it('leads from a shortfall to the app', () => {
    show('en');
    const link = screen.getByRole('link', { name: 'Start closing the gap today' });
    expect(link.getAttribute('href')).toBe('https://app.example.com/signin');
  });
});
