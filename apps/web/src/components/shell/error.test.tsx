import { I18nProvider } from '@barakah/ui/i18n/client';
import { renderToStaticMarkup } from 'react-dom/server';
import { expect, test, vi } from 'vitest';
import AppError from '../../app/(app)/error';

vi.mock('next/navigation', () => ({ useRouter: () => ({ refresh: vi.fn() }) }));

test('the error screen does not assume a household', () => {
  const markup = renderToStaticMarkup(
    <I18nProvider locale="en">
      <AppError error={null} retry={() => {}} />
    </I18nProvider>,
  );
  // It also stands in for the settings and an invite, which have no month.
  expect(markup).toContain('Could not load this page.');
  expect(markup).toMatch(/<a[^>]*href="\/"/);
  expect(markup).not.toContain('household');
});
