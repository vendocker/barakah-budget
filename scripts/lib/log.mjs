/** Tiny coloured logger, builtins only (runs before dependencies are installed). */
const color = (code) => (s) => (process.stdout.isTTY ? `\x1b[${code}m${s}\x1b[0m` : s);
const bold = color('1');
const green = color('32');
const yellow = color('33');
const red = color('31');
const dim = color('2');

export const log = {
  step: (msg) => console.log(`\n${bold('›')} ${bold(msg)}`),
  ok: (msg) => console.log(`  ${green('✓')} ${msg}`),
  info: (msg) => console.log(`  ${dim(msg)}`),
  warn: (msg) => console.log(`  ${yellow('!')} ${msg}`),
  fail: (msg) => console.error(`  ${red('✗')} ${msg}`),
};
