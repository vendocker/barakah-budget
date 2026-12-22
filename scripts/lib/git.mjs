import { capture } from './exec.mjs';

const lines = (s) => (s ? s.split(/\r?\n/).filter(Boolean) : []);

/** Files changed on this branch vs `base` (committed, staged and unstaged). */
export function gatherChangedPaths(base = 'origin/develop', cwd = process.cwd()) {
  let ref = base;
  if (capture('git', ['rev-parse', '--verify', '--quiet', ref], { cwd }) === null) {
    const fallback = base.replace(/^origin\//, '');
    if (capture('git', ['rev-parse', '--verify', '--quiet', fallback], { cwd }) === null) {
      throw new Error(`Neither ${base} nor ${fallback} exists. Run \`git fetch origin develop\`.`);
    }
    console.warn(`! ${base} not found, comparing against local ${fallback}.`);
    ref = fallback;
  }
  const mergeBase = capture('git', ['merge-base', ref, 'HEAD'], { cwd });
  if (!mergeBase) throw new Error(`No common ancestor between ${ref} and HEAD.`);
  return {
    ref,
    paths: [
      ...lines(capture('git', ['diff', '--name-only', '--diff-filter=ACMR', mergeBase], { cwd })),
      ...lines(capture('git', ['diff', '--name-only', '--diff-filter=ACMR'], { cwd })),
      ...lines(capture('git', ['diff', '--name-only', '--diff-filter=ACMR', '--cached'], { cwd })),
      ...lines(capture('git', ['ls-files', '--others', '--exclude-standard'], { cwd })),
    ],
  };
}
