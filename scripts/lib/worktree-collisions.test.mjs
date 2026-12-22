import { describe, expect, test } from 'vitest';
import { otherWorktrees, staleDatabases, worktreeSlug } from './worktree.mjs';

const main = 'E:/x/barakah-budget';

describe('worktree slug uniqueness', () => {
  test('names differing only in case or separators get different slugs', () => {
    const a = worktreeSlug('E:/x/barakah-budget.worktrees/Feat X', main);
    const b = worktreeSlug('E:/x/barakah-budget.worktrees/feat-x', main);
    expect(a).not.toBe(b);
    expect(a).toMatch(/^feat_x_[0-9a-f]{6}$/);
  });

  test('same folder name under different parents gets different slugs', () => {
    expect(worktreeSlug('E:/x/a/feat-x', main)).not.toBe(worktreeSlug('E:/x/b/feat-x', main));
  });

  test('non-Latin folder names get distinct, valid slugs', () => {
    const a = worktreeSlug('E:/x/wt/বাজেট', main);
    const b = worktreeSlug('E:/x/wt/বাজেট-২', main);
    expect(a).not.toBe(b);
    expect(a).toMatch(/^[a-z0-9_]+$/);
  });

  test('slug is stable for the same path', () => {
    expect(worktreeSlug('E:/x/wt/feat-x', main)).toBe(worktreeSlug('E:/x/wt/feat-x/', main));
  });
});

test('otherWorktrees excludes this checkout by path, not by slug', () => {
  const all = [main, 'E:/x/wt/feat-x', 'E:/x/other/feat-x'];
  expect(otherWorktrees(all, 'E:/x/wt/feat-x')).toEqual([main, 'E:/x/other/feat-x']);
});

test('staleDatabases keeps databases a live worktree env file points at', () => {
  expect(
    staleDatabases(
      ['barakah_dev_old_abc123', 'barakah_dev_gone_def456'],
      ['renamed_999999'],
      ['barakah_dev_old_abc123'],
    ),
  ).toEqual(['barakah_dev_gone_def456']);
});
