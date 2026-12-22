import { capture } from './exec.mjs';
import { parseWorktreeList } from './worktree.mjs';

/** Paths of this checkout and the main checkout (first entry of `git worktree list`). */
export function repoContext(cwd = process.cwd()) {
  const root = capture('git', ['rev-parse', '--show-toplevel'], { cwd });
  if (!root) throw new Error('Not inside a git checkout. Clone the repository first.');
  const list = parseWorktreeList(
    capture('git', ['worktree', 'list', '--porcelain'], { cwd }) ?? '',
  );
  return { root, mainRoot: list[0] ?? root, worktrees: list };
}
