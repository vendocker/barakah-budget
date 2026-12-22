import { readFileSync } from 'node:fs';
import { expect, test } from 'vitest';

const css = readFileSync(new URL('./theme.css', import.meta.url), 'utf8');

/** The custom properties of the first block that opens with `selector {`. */
function block(selector: string): Record<string, string> {
  const start = css.indexOf(`${selector} {`);
  expect(start, `${selector} block`).toBeGreaterThanOrEqual(0);
  const body = css.slice(start, css.indexOf('}', start));
  return Object.fromEntries(
    [...body.matchAll(/(--[a-z-]+)\s*:\s*([^;]+);/g)].map((m) => [m[1], m[2]]),
  );
}

test('theme.css defines only --ui-* custom properties outside @theme', () => {
  const root = css.slice(0, css.indexOf('@theme'));
  expect(
    [...root.matchAll(/(--[a-z-]+)\s*:/g)].map((m) => m[1]).filter((v) => !v?.startsWith('--ui-')),
  ).toEqual([]);
});

test('dark is the default palette, light sits under html.light', () => {
  expect(block(':root')).toEqual({
    '--ui-background': '#090f0d',
    '--ui-card': '#111b17',
    '--ui-foreground': '#eee8da',
    '--ui-primary': '#4cc495',
    '--ui-primary-foreground': '#090f0d',
    '--ui-muted': '#1b2b25',
    '--ui-muted-foreground': '#a9ae9f',
    '--ui-border': '#213530',
    '--ui-savings': '#d9ad5b',
    '--ui-spending': '#e8866b',
    '--ui-radius': '0.625rem',
  });
  expect(block('html.light')).toEqual({
    '--ui-background': '#f6f1e6',
    '--ui-card': '#fffdf8',
    '--ui-foreground': '#14231d',
    '--ui-primary': '#177a54',
    '--ui-primary-foreground': '#f4ecda',
    '--ui-muted': '#e9e2d2',
    '--ui-muted-foreground': '#5b6458',
    '--ui-border': '#dcd3c0',
    '--ui-savings': '#9a6d1e',
    '--ui-spending': '#b4532f',
  });
});

test('browser defaults are reset for our components only, in the base layer', () => {
  const base = css.slice(css.indexOf('@layer base'));
  expect(base).toContain(":where([data-slot='button'], [data-slot='input'])");
  expect(base).toContain('font: inherit');
  expect(base).toContain('border: 0 solid');
});

test('element defaults sit in the base layer, so utility classes can override them', () => {
  const styles = readFileSync(new URL('./base.css', import.meta.url), 'utf8');
  const layer = styles.slice(
    styles.indexOf('@layer base {'),
    styles.indexOf('\n}', styles.indexOf('@layer base {')),
  );
  for (const selector of ['h1,', 'h2 {', 'h3 {', 'p {']) expect(layer).toContain(`\n  ${selector}`);
});
