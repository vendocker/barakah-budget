// The rules behind `pnpm check:design`: the look comes from docs/superpowers/design/mobile-ui only.

/** Colours the old pages' CSS had before this check. Do not add to it: new screens use the tokens. */
const LEGACY_COLOURS = [
  '#0d1512',
  '#15221d',
  '#2d463e',
  '#8f9689',
  '#ffffff',
  '#000000',
  '#3cc48f',
  '#d8b46a',
  '#6bdcae',
  '#1a1408',
  '#f6fbf8',
  '#126645',
  '#f2837a',
  '#3d5964',
  '#ffc9c3',
  '#b8f0d7',
  '#0b1114',
  '#040807',
];
const mayUseLegacy = (file) => file.endsWith('.css') || file.endsWith('/opengraph-image.tsx');

const ALLOWED_FONTS = new Set([
  'Fraunces',
  'Instrument_Sans',
  'Noto_Sans_Bengali',
  'Hind_Siliguri', // until plan 01 replaces it with Noto Sans Bengali
]);

/** Only the repository owner changes these in a pull request to develop. */
const LOCKED = [
  /^docs\/superpowers\/design\//,
  /^scripts\/check-design\.mjs$/,
  /^scripts\/lib\/design(\.test)?\.mjs$/,
];

const FOREIGN_PACKAGES =
  /^(react-icons|@heroicons\/|@fortawesome\/|@tabler\/icons|@phosphor-icons\/|phosphor-react|@mui\/|@material-ui\/|antd$|@ant-design\/|@chakra-ui\/|@mantine\/|@nextui-org\/|@heroui\/|bootstrap$|react-bootstrap$|daisyui$|flowbite|styled-components$|@emotion\/|@fontsource)/;

const TAILWIND_COLOUR =
  /\b(?:bg|text|border(?:-[xytrblse])?|ring|fill|stroke|from|via|to|outline|divide|accent|caret|decoration|shadow|placeholder)-(?:white|(?:slate|gray|zinc|neutral|stone|red|orange|amber|yellow|lime|green|emerald|teal|cyan|sky|blue|indigo|violet|purple|fuchsia|pink|rose)-\d{2,3})\b/g;

const NAMED_COLOUR =
  /\b(?:color|background|backgroundColor|background-color|borderColor|border-color|fill|stroke)\s*[:=]\s*["'{]*\s*(?:white|red|green|blue|yellow|orange|purple|pink|gr[ae]y|teal|cyan|magenta|gold|brown|navy|lime|indigo|violet)\b/g;

const LITERAL = /(?<![\w&/-])#[0-9a-f]{3,8}\b|\b(?:rgba?|hsla?|hwb|lab|lch|oklab|oklch)\([^)]*\)/gi;

/** Theme variable in packages/ui/src/styles/theme.css -> row in the design's token table. */
const THEME_ROLES = {
  '--ui-background': 'background',
  '--ui-card': 'card',
  '--ui-muted': 'muted',
  '--ui-border': 'border',
  '--ui-foreground': 'text',
  '--ui-muted-foreground': 'muted text',
  '--ui-primary': 'primary',
  '--ui-primary-foreground': 'text on primary',
  '--ui-savings': 'savings',
  '--ui-spending': 'spending',
};

/** `#abc`, `#aabbccdd` and `rgb(1 2 3 / 0.5)` as `#rrggbb`; anything else is returned as written. */
export function baseColour(literal) {
  const s = literal.toLowerCase();
  if (s.startsWith('#')) {
    const hex = s.slice(1);
    if (hex.length === 3 || hex.length === 4) {
      return `#${[...hex.slice(0, 3)].map((c) => c + c).join('')}`;
    }
    return `#${hex.slice(0, 6)}`;
  }
  const rgb = /^rgba?\(\s*(\d+)[\s,]+(\d+)[\s,]+(\d+)\s*(?:[/,][^)]*)?\)$/.exec(s);
  if (!rgb) return s;
  return `#${rgb
    .slice(1, 4)
    .map((n) => Number(n).toString(16).padStart(2, '0'))
    .join('')}`;
}

/** The design README's token table: Map of token name -> { dark, light }. */
export function readTokens(readme) {
  const tokens = new Map();
  for (const m of readme.matchAll(
    /\|\s*([^|]+?)\s*\|\s*`(#[0-9a-f]{6})`\s*\|\s*`(#[0-9a-f]{6})`\s*\|/gi,
  )) {
    tokens.set(m[1], { dark: m[2].toLowerCase(), light: m[3].toLowerCase() });
  }
  if (!tokens.has('primary')) throw new Error('No token table found in the design README.');
  return tokens;
}

/** Every colour the design uses: the token table plus the colours drawn in the screens' HTML files. */
export function designColours(tokens, screens) {
  const colours = new Set();
  for (const { dark, light } of tokens.values()) colours.add(dark).add(light);
  for (const html of screens) {
    for (const m of html.matchAll(LITERAL)) colours.add(baseColour(m[0]));
  }
  return colours;
}

export const isScreenFile = (file) =>
  /^(apps\/(?!api\/)[^/]+|packages\/ui)\//.test(file) &&
  /\.(tsx?|jsx?|mjs|css|scss)$/.test(file) &&
  !/\.test\.[a-z]+$/.test(file);

/** Blanks out comments but keeps line numbers. */
const withoutComments = (text) =>
  text
    .replace(/\/\*[\s\S]*?\*\//g, (c) => c.replace(/[^\n]/g, ' '))
    .replace(/(^|\s)\/\/.*$/gm, '$1');

export function checkFile(file, text, colours) {
  const allowed = new Set([...colours, ...(mayUseLegacy(file) ? LEGACY_COLOURS : [])]);
  const code = withoutComments(text);
  const problems = [];
  const report = (index, message) =>
    problems.push({ file, line: code.slice(0, index).split('\n').length, message });

  for (const m of code.matchAll(LITERAL)) {
    if (/href=["'{`]*$/.test(code.slice(Math.max(0, m.index - 8), m.index))) continue;
    if (!allowed.has(baseColour(m[0]))) report(m.index, `colour ${m[0]} is not in the design`);
  }
  for (const m of code.matchAll(TAILWIND_COLOUR)) {
    report(
      m.index,
      `${m[0]} is a Tailwind colour, not a design token (use bg-primary, text-foreground, ...)`,
    );
  }
  for (const m of code.matchAll(NAMED_COLOUR)) report(m.index, `"${m[0]}" is not in the design`);

  for (const m of code.matchAll(/import\s*\{([^}]*)\}\s*from\s*['"]next\/font\/google['"]/g)) {
    for (const font of m[1].split(',').map((s) => s.trim().split(/\s+as\s+/)[0])) {
      if (font && !ALLOWED_FONTS.has(font)) report(m.index, `font ${font} is not in the design`);
    }
  }
  for (const m of code.matchAll(/next\/font\/local|@font-face|fonts\.googleapis\.com/g)) {
    report(m.index, `${m[0]}: fonts come from the design only`);
  }
  return problems;
}

/** Each theme variable must hold the colour the design gives that role, in both themes. */
export function checkTheme(file, css, tokens) {
  const problems = [];
  for (const [selector, theme] of [
    [':root', 'dark'],
    ['html.light', 'light'],
  ]) {
    const start = css.indexOf(`${selector} {`);
    const body = start < 0 ? '' : css.slice(start, css.indexOf('}', start));
    for (const [variable, role] of Object.entries(THEME_ROLES)) {
      const value = new RegExp(`${variable}\\s*:\\s*([^;]+);`).exec(body)?.[1].trim().toLowerCase();
      const want = tokens.get(role)?.[theme];
      if (value !== want) {
        problems.push({
          file,
          line: 1,
          message: `${variable} (${theme}) is ${value ?? 'missing'}, the design says ${want}`,
        });
      }
    }
  }
  return problems;
}

export function checkPackages(file, json) {
  const pkg = JSON.parse(json);
  return Object.keys({ ...pkg.dependencies, ...pkg.devDependencies })
    .filter((name) => FOREIGN_PACKAGES.test(name))
    .map((name) => ({
      file,
      line: 1,
      message: `${name} brings another look (use @barakah/ui components and lucide-react icons)`,
    }));
}

export function checkLocked(changed, author, owner) {
  if (author.toLowerCase() === owner.toLowerCase()) return [];
  return changed
    .filter((file) => LOCKED.some((re) => re.test(file)))
    .map((file) => ({ file, line: 1, message: `only ${owner} changes the design and its check` }));
}
