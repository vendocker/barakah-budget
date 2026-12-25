// @vitest-environment jsdom
import type { LedgerStatus } from '@barakah/shared';
import { I18nProvider } from '@barakah/ui/i18n/client';
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { StatusHeader } from './status-header';

vi.mock('next/navigation', () => ({ useRouter: () => ({ refresh: vi.fn() }) }));
afterEach(cleanup);

const status: LedgerStatus = {
  income: 5_200_000,
  plannedLeft: 1_100_000,
  spent: 2_300_000,
  availableNow: 400_000,
  saved: 2_900_000,
  savingGoal: 500_000,
};
const show = (changes: Partial<LedgerStatus> = {}) =>
  render(
    <I18nProvider locale="bn">
      <StatusHeader status={{ ...status, ...changes }} />
    </I18nProvider>,
  );
const bar = (container: HTMLElement) =>
  container.querySelector<HTMLElement>('[data-slot="goal-bar"]');

describe('StatusHeader', () => {
  it('shows the five figures in Bangla with taka values', () => {
    show();
    const figures = [
      ['মোট আয়', '৳৫২,০০০'],
      ['পরিকল্পনার পর বাকি', '৳১১,০০০'],
      ['খরচ হয়েছে', '৳২৩,০০০'],
      ['এখন খরচ করা যাবে', '৳৪,০০০'],
      ['জমেছে', '৳২৯,০০০'],
    ];
    for (const [label, amount] of figures) {
      expect(screen.getByText(label as string).nextElementSibling?.textContent).toBe(amount);
    }
    expect(screen.getByText('লক্ষ্য ৳৫,০০০')).toBeTruthy();
    expect(screen.queryByText(/পিছিয়ে/)).toBeNull();
  });

  it('pairs each label with its figure for screen readers', () => {
    const { container } = show();
    const groups = [...(container.querySelector('dl')?.children ?? [])];
    expect(groups.map((g) => [...g.children].map((c) => c.tagName).join())).toEqual(
      Array.from({ length: 5 }, () => 'DT,DD'),
    );
  });

  it('says how far behind the saving goal the month is', () => {
    const { container } = show({ saved: 300_000 });
    expect(screen.getByText('জমানোর লক্ষ্য থেকে ৳২,০০০ পিছিয়ে')).toBeTruthy();
    expect(bar(container)?.style.width).toBe('60%');
  });

  it('keeps the goal bar between empty and full, and leaves it out without a goal', () => {
    expect(bar(show().container)?.style.width).toBe('100%');
    cleanup();
    expect(bar(show({ saved: -100 }).container)?.style.width).toBe('0%');
    cleanup();
    expect(bar(show({ savingGoal: 0 }).container)).toBeNull();
  });
});
