// @vitest-environment jsdom

import { fireEvent, render, screen } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import OfflinePage from './page';

const reload = vi.fn();
vi.mock('@barakah/ui/i18n/client', () => ({
  useI18n: () => ({
    t: { ledger: { loadFailed: 'Could not load your household.' }, common: { retry: 'Try again' } },
  }),
}));

afterEach(() => vi.unstubAllGlobals());

it('shows the translated load failure and reloads when retry is pressed', () => {
  vi.stubGlobal('location', { reload });
  render(<OfflinePage />);

  expect(screen.getByRole('alert').textContent).toBe('Could not load your household.');
  fireEvent.click(screen.getByRole('button', { name: 'Try again' }));
  expect(reload).toHaveBeenCalledOnce();
});
