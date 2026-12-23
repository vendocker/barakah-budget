import { readFileSync } from 'node:fs';
import { expect, test } from 'vitest';

const read = (file: string) => readFileSync(new URL(file, import.meta.url), 'utf8');
const css = read('./theme.css');
const themeAt = css.indexOf('@theme');

/** The `--ui-*` values declared in the block that starts with `selector {`. */
function palette(selector: string): Record<string, string> {
  const start = css.indexOf(`${selector} {`);
  expect(start, `${selector} block`).toBeGreaterThan(-1);
  const block = css.slice(start, css.indexOf('}', start));
  return Object.fromEntries(
    [...block.matchAll(/--ui-([a-z-]+):\s*([^;]+);/g)].map((m) => [m[1], m[2]]),
  );
}

test('theme.css defines only --ui-* custom properties outside @theme', () => {
  const names = [...css.slice(0, themeAt).matchAll(/(--[a-z-]+)\s*:/g)].map((m) => m[1] ?? '');
  expect(names.length).toBeGreaterThan(0);
  expect(names.filter((v) => !v.startsWith('--ui-'))).toEqual([]);
});

// Values from docs/superpowers/design/mobile-ui/README.md and the UI foundation spec.
test('dark is the default palette', () => {
  expect(palette(':root')).toEqual({
    background: '#090f0d',
    card: '#111b17',
    foreground: '#eee8da',
    heading: '#f4ecda',
    primary: '#4cc495',
    'primary-foreground': '#090f0d',
    muted: '#1b2b25',
    inset: '#15221d',
    nav: '#0d1512',
    'muted-foreground': '#a9ae9f',
    placeholder: '#8f9689',
    border: '#213530',
    'border-strong': '#2d463e',
    savings: '#d9ad5b',
    spending: '#e8866b',
    skeleton: '#16241f',
    'skeleton-bright': '#1f322b',
    radius: '0.75rem',
  });
});

test('light palette applies under html.light', () => {
  expect(palette('html.light')).toEqual({
    background: '#f6f1e6',
    card: '#fffdf8',
    foreground: '#14231d',
    heading: '#14231d',
    primary: '#177a54',
    'primary-foreground': '#f4ecda',
    muted: '#e9e2d2',
    inset: '#efe8d8',
    nav: '#fffdf8',
    'muted-foreground': '#5b6458',
    placeholder: '#5b6458',
    border: '#dcd3c0',
    'border-strong': '#dcd3c0',
    savings: '#9a6d1e',
    spending: '#b4532f',
    skeleton: '#e9e2d2',
    'skeleton-bright': '#f6f1e6',
  });
});

test('every colour is exposed to Tailwind, with spending as destructive', () => {
  const theme = css.slice(themeAt);
  for (const name of Object.keys(palette('html.light'))) {
    expect(theme).toContain(`--color-${name}: var(--ui-${name});`);
  }
  expect(theme).toContain('--color-destructive: var(--ui-spending);');
});

test("today's heading, paragraph and link defaults lose to Tailwind classes", () => {
  const layer = /@layer base \{\n([\s\S]*?)\n\}/.exec(read('./base.css'))?.[1] ?? '';
  expect(layer).toMatch(/^ {2}h1,\n {2}h2,\n {2}h3 \{/m);
  expect(layer).toMatch(/^ {2}p \{/m);
  expect(layer).toMatch(/^ {2}a \{/m);
  expect(layer).toMatch(/^ {2}a:hover \{/m);
});

test("rounded-sm is Tailwind's size, not the 10px --radius-sm of today's pages", () => {
  // `@theme inline` writes the value into the class, so tokens.css cannot override it.
  expect(css.slice(themeAt)).toContain('--radius-sm: 0.25rem;');
});

test('placeholders show at full colour in every browser', () => {
  expect(css).toMatch(/\[data-slot='input'\]::placeholder \{\s*opacity: 1;/);
});
