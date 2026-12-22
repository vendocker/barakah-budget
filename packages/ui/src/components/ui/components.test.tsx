import type { ReactElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, test, vi } from 'vitest';
import { I18nProvider } from '../../i18n/client';
import { bn } from '../../i18n/dictionaries';
import { Button } from './button';
import { ConfirmDialog } from './confirm-dialog';
import { Input } from './input';
import { Skeleton } from './skeleton';

vi.mock('next/navigation', () => ({ useRouter: () => ({ refresh: () => {} }) }));

const html = (el: ReactElement) => renderToStaticMarkup(el);
/** Class names of the first element. */
const classes = (el: ReactElement) => (/class="([^"]*)"/.exec(html(el))?.[1] ?? '').split(' ');

describe('Button', () => {
  test('defaults to type=button and the primary variant', () => {
    expect(html(<Button>Save</Button>)).toContain('type="button"');
    expect(html(<Button>Save</Button>)).toContain('bg-primary text-primary-foreground');
    expect(html(<Button type="submit">Save</Button>)).toContain('type="submit"');
  });

  test('has the canvas size: 52px high, theme radius, slot for the reset', () => {
    expect(classes(<Button>Save</Button>)).toEqual(
      expect.arrayContaining(['min-h-13', 'rounded-lg', 'text-base', 'py-2']),
    );
    expect(html(<Button>Save</Button>)).toContain('data-slot="button"');
  });

  test('outline uses the strong border and no fill', () => {
    const outline = classes(<Button variant="outline">Save</Button>);
    expect(outline).toContain('border-border-strong');
    expect(outline.filter((c) => c.startsWith('bg-'))).toEqual([]);
  });

  test("a screen's class replaces the default", () => {
    const pill = classes(<Button className="rounded-full">Add</Button>);
    expect(pill).toContain('rounded-full');
    expect(pill).not.toContain('rounded-lg');
  });
});

describe('Input', () => {
  test('has the canvas size, strong border and its own text colour', () => {
    expect(classes(<Input />)).toEqual(
      expect.arrayContaining(['min-h-13', 'rounded-lg', 'border-border-strong', 'text-foreground']),
    );
    expect(html(<Input name="email" type="email" />)).toContain('data-slot="input"');
  });

  test("a screen's fill replaces the default", () => {
    const onPage = classes(<Input className="bg-card" />);
    expect(onPage).toContain('bg-card');
    expect(onPage).not.toContain('bg-background');
  });
});

describe('ConfirmDialog', () => {
  const dialog = (busy?: boolean) =>
    html(
      <I18nProvider locale="bn">
        <ConfirmDialog
          title="মুছে ফেলবেন?"
          body="b"
          confirmLabel="Delete"
          busy={busy}
          onConfirm={() => {}}
          onCancel={() => {}}
        />
      </I18nProvider>,
    );

  test('uses the dictionary for Cancel and is labelled and described by its text', () => {
    expect(dialog()).toContain(bn.common.cancel);
    expect(dialog()).toContain('role="alertdialog"');
    const id = /aria-labelledby="([^"]+)"/.exec(dialog())?.[1];
    expect(dialog()).toContain(`<h2 id="${id}"`);
    const bodyId = /aria-describedby="([^"]+)"/.exec(dialog())?.[1];
    expect(dialog()).toContain(`<p id="${bodyId}"`);
  });

  test('sets its own colours, so it reads on either theme', () => {
    expect(dialog()).toContain('text-heading');
    expect(dialog()).toContain('text-muted-foreground');
  });

  test('busy disables only the confirm button', () => {
    expect(dialog().match(/ disabled=""/g)).toBeNull();
    expect(dialog(true).match(/ disabled=""/g)).toHaveLength(1);
  });
});

test('Skeleton is decorative and sweeps', () => {
  const skeleton = html(<Skeleton className="h-4 w-24" />);
  expect(skeleton).toContain('aria-hidden="true"');
  expect(skeleton).toContain('animate-skeleton');
  expect(skeleton).toContain('motion-reduce:animate-none');
  expect(skeleton).toContain('h-4 w-24');
});
