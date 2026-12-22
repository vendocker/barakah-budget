import { renderToStaticMarkup } from 'react-dom/server';
import { expect, test, vi } from 'vitest';
import { I18nProvider } from '../../i18n/client';
import { bn } from '../../i18n/dictionaries';
import { Button } from './button';
import { ConfirmDialog } from './confirm-dialog';
import { Input } from './input';
import { Skeleton } from './skeleton';

// I18nProvider refreshes the route after a language change; there is no router in a static render.
vi.mock('next/navigation', () => ({ useRouter: () => ({ refresh: () => {} }) }));

test('Button defaults to type=button and the primary variant', () => {
  const html = renderToStaticMarkup(<Button>Save</Button>);
  expect(html).toContain('type="button"');
  expect(html).toContain('bg-primary text-primary-foreground');
});

test('Input passes its props on and lets className win', () => {
  const html = renderToStaticMarkup(<Input name="amount" className="px-5" />);
  expect(html).toContain('name="amount"');
  expect(html).toContain('min-h-11');
  expect(html).toContain('px-5');
  expect(html).not.toContain('px-3');
});

test('Button and Input carry the data-slot that theme.css resets', () => {
  expect(renderToStaticMarkup(<Button>Save</Button>)).toContain('data-slot="button"');
  expect(renderToStaticMarkup(<Input />)).toContain('data-slot="input"');
});

test('ConfirmDialog uses the dictionary for Cancel', () => {
  const html = renderToStaticMarkup(
    <I18nProvider locale="bn">
      <ConfirmDialog
        title="t"
        body="b"
        confirmLabel="Delete"
        onConfirm={() => {}}
        onCancel={() => {}}
      />
    </I18nProvider>,
  );
  expect(html).toContain(bn.common.cancel);
  expect(html).toContain('role="alertdialog"');
});

test('Skeleton is decorative and pulses', () => {
  const html = renderToStaticMarkup(<Skeleton className="h-4 w-24" />);
  expect(html).toContain('aria-hidden="true"');
  expect(html).toContain('animate-pulse');
  expect(html).toContain('h-4 w-24');
});
