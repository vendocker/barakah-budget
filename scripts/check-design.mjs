#!/usr/bin/env node
// `pnpm check:design`: fail when a screen leaves the approved design. See docs/design-rules.md.
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import {
  checkFile,
  checkLocked,
  checkPackages,
  checkTheme,
  designColours,
  isScreenFile,
  readTokens,
} from './lib/design.mjs';

const git = (...args) =>
  execFileSync('git', args, { encoding: 'utf8' }).split('\n').filter(Boolean);
process.chdir(git('rev-parse', '--show-toplevel')[0]);

const read = (file) => readFileSync(file, 'utf8');
const files = git('ls-files', '--cached', '--others', '--exclude-standard').filter(existsSync);
const DESIGN = 'docs/superpowers/design/mobile-ui/';
const tokens = readTokens(read(`${DESIGN}README.md`));
const screens = files.filter((file) => file.startsWith(DESIGN) && file.endsWith('.html'));
const colours = designColours(tokens, screens.map(read));

const problems = files.flatMap((file) => {
  if (/^(apps\/(?!api\/)[^/]+|packages\/ui)\/package\.json$/.test(file)) {
    return checkPackages(file, read(file));
  }
  if (!isScreenFile(file)) return [];
  const found = checkFile(file, read(file), colours);
  if (file === 'packages/ui/src/styles/theme.css')
    found.push(...checkTheme(file, read(file), tokens));
  return found;
});

// Set by CI on pull requests to develop, where HEAD is the merge commit and HEAD^1 is develop.
const { PR_AUTHOR, REPO_OWNER } = process.env;
if (PR_AUTHOR && REPO_OWNER) {
  const changed = git('diff', '--name-only', '--no-renames', 'HEAD^1', 'HEAD');
  problems.push(...checkLocked(changed, PR_AUTHOR, REPO_OWNER));
}

for (const { file, line, message } of problems) {
  console.error(
    process.env.GITHUB_ACTIONS
      ? `::error file=${file},line=${line}::${message}`
      : `${file}:${line}  ${message}`,
  );
}
if (problems.length > 0) {
  console.error(`\n${problems.length} design problem(s). See docs/design-rules.md.`);
  process.exit(1);
}
console.log('Design check passed.');
