import { readdirSync, readFileSync } from 'node:fs';
import { describe, expect, test } from 'vitest';
import {
  baseColour,
  checkFile,
  checkLocked,
  checkPackages,
  checkTheme,
  designColours,
  isScreenFile,
  readTokens,
} from './design.mjs';

const dir = new URL('../../docs/superpowers/design/mobile-ui/', import.meta.url);
const readDesign = (name) => readFileSync(new URL(name, dir), 'utf8');
const readme = readDesign('README.md');
const screens = readdirSync(dir).filter((name) => name.endsWith('.html'));
const tokens = readTokens(readme);
const colours = designColours(tokens, screens.map(readDesign));
const messages = (text, file = 'apps/web/src/app/page.tsx') =>
  checkFile(file, text, colours).map((p) => p.message);

test('reads both themes from the design README', () => {
  expect(tokens.get('primary')).toEqual({ dark: '#4cc495', light: '#177a54' });
  expect(tokens.get('text on primary')).toEqual({ dark: '#090f0d', light: '#f4ecda' });
  expect(() => readTokens('# no table')).toThrow();
});

test('compares colours without their opacity', () => {
  expect(baseColour('#FFF')).toBe('#ffffff');
  expect(baseColour('#4cc49580')).toBe('#4cc495');
  expect(baseColour('rgb(76 196 149 / 0.12)')).toBe('#4cc495');
  expect(baseColour('rgba(76, 196, 149, 0.12)')).toBe('#4cc495');
});

test('the README lists every screen file', () => {
  expect(screens.filter((name) => !readme.includes(`\`${name}\``))).toEqual([]);
});

test("a colour drawn in a screen's design file is part of the design", () => {
  const extra = designColours(tokens, ['<i style="color:#123456;background:rgba(1,2,3,.5)"></i>']);
  expect(extra.has('#123456') && extra.has('#010203')).toBe(true);
  expect(messages(`const c = '#2d463e';`)).toEqual([]); // the strong border on most screens
});

describe('screens', () => {
  test.each([
    `<div className="bg-primary text-foreground bg-black/40" />`,
    `const c = '#4cc495';`,
    `const c = 'rgb(76 196 149 / 0.12)';`,
    `<a href="#add">x</a>`,
    `// see #123 and #ff0000`,
    `import { Instrument_Sans } from 'next/font/google';`,
  ])('allows %s', (code) => expect(messages(code)).toEqual([]));

  test.each([
    `const c = '#ff0000';`,
    `<div className="bg-[#123456]" />`,
    `const c = 'rgb(1, 2, 3)';`,
    `const c = 'oklch(0.7 0.1 200)';`,
    `<div className="bg-red-500" />`,
    `<div className="hover:text-white" />`,
    `<div style={{ color: 'red' }} />`,
    `import { Roboto } from 'next/font/google';`,
    `import localFont from 'next/font/local';`,
  ])('rejects %s', (code) => expect(messages(code)).toHaveLength(1));

  test("the old pages' colours pass in CSS only", () => {
    expect(messages('a { color: #6bdcae; }', 'apps/web/src/app/globals.css')).toEqual([]);
    expect(messages(`const c = '#6bdcae';`)).toHaveLength(1);
  });

  test('reports the line', () => {
    expect(checkFile('apps/web/a.tsx', `/* a\n b */\nconst c = '#ff0000';`, colours)[0].line).toBe(
      3,
    );
  });
});

test('covers every web app and the ui package, not the API or tests', () => {
  expect(isScreenFile('apps/web/src/a.tsx')).toBe(true);
  expect(isScreenFile('apps/site/src/a.css')).toBe(true);
  expect(isScreenFile('packages/ui/src/a.ts')).toBe(true);
  expect(isScreenFile('apps/api/src/a.ts')).toBe(false);
  expect(isScreenFile('packages/ui/src/a.test.ts')).toBe(false);
});

test('a theme variable must hold the colour of its own role', () => {
  const roles = {
    background: 'background',
    card: 'card',
    muted: 'muted',
    border: 'border',
    foreground: 'text',
    'muted-foreground': 'muted text',
    primary: 'primary',
    'primary-foreground': 'text on primary',
    savings: 'savings',
    spending: 'spending',
  };
  const block = (theme) =>
    Object.entries(roles)
      .map(([name, role]) => `--ui-${name}: ${tokens.get(role)[theme]};`)
      .join('\n');
  const css = `:root {\n${block('dark')}\n}\nhtml.light {\n${block('light')}\n}`;
  expect(checkTheme('theme.css', css, tokens)).toEqual([]);
  const swapped = css.replace('--ui-primary: #4cc495', '--ui-primary: #d9ad5b');
  expect(checkTheme('theme.css', swapped, tokens)).toHaveLength(1);
});

test('rejects other component and icon libraries', () => {
  const json = JSON.stringify({ dependencies: { 'lucide-react': '1', 'react-icons': '1' } });
  expect(checkPackages('apps/web/package.json', json)).toHaveLength(1);
});

test('only the owner changes the design and its check', () => {
  const changed = ['docs/superpowers/design/mobile-ui/Plan.html', 'scripts/lib/design.mjs', 'a.ts'];
  expect(checkLocked(changed, 'someone', 'vendocker')).toHaveLength(2);
  expect(checkLocked(changed, 'Vendocker', 'vendocker')).toEqual([]);
});
