import { renderToStaticMarkup } from 'react-dom/server';
import { expect, it, vi } from 'vitest';
import { AppFrame } from './app-frame';

vi.mock('@barakah/ui/i18n/server', () => ({
  getI18n: async () => ({ t: { common: { skipToContent: 'Skip to content' } } }),
}));
vi.mock('../pwa/offline-indicator', () => ({
  OfflineIndicator: () => <aside data-testid="offline-banner">Offline</aside>,
}));

it('keeps the offline banner and expense shell inside one viewport-height flex column', async () => {
  const markup = renderToStaticMarkup(
    await AppFrame({ children: <main className="expenses-page">Expenses</main> }),
  );

  expect(markup).toContain(
    'class="flex min-h-dvh flex-col bg-background font-sans text-foreground has-[.expenses-page]:h-dvh has-[.expenses-page]:overflow-hidden" data-slot="app"',
  );
  expect(markup).toContain('<aside data-testid="offline-banner">Offline</aside>');
  expect(markup).toContain('has-[.expenses-page]:min-h-0 has-[.expenses-page]:flex-1');
  expect(markup.indexOf('data-testid="offline-banner"')).toBeLessThan(
    markup.indexOf('class="mx-auto w-full max-w-[480px]'),
  );
});
