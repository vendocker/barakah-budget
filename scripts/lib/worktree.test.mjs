import { describe, expect, test } from 'vitest';
import { dbNames, parseWorktreeList, worktreeSlug } from './worktree.mjs';

const main = 'E:/x/barakah-budget';
const wt = (name) => `E:/x/barakah-budget.worktrees/${name}`;

describe('worktreeSlug', () => {
  test('worktreeSlug main checkout is "main"', () => {
    expect(worktreeSlug(main, main)).toBe('main');
  });

  test('worktreeSlug sanitises names', () => {
    expect(worktreeSlug(wt('Feat Budgets.v2'), main)).toMatch(/^feat_budgets_v2_[0-9a-f]{6}$/);
    expect(worktreeSlug(wt('123-fix'), main)).toMatch(/^w_123_fix_[0-9a-f]{6}$/);
    expect(worktreeSlug(wt('Café-Ünïcode'), main)).toMatch(/^cafe_unicode_[0-9a-f]{6}$/);
  });

  test('worktreeSlug never collides with the main checkout', () => {
    expect(worktreeSlug(wt('main'), main)).not.toBe('main');
  });

  test('worktreeSlug shortens long names and keeps them unique', () => {
    const a = worktreeSlug(wt('x'.repeat(85) + 'aaaaa'), main);
    const b = worktreeSlug(wt('x'.repeat(85) + 'bbbbb'), main);
    expect(a.length).toBeLessThanOrEqual(47);
    expect(a).not.toBe(b);
    for (const s of [a, b, 'main']) {
      expect(dbNames(s).test.length).toBeLessThanOrEqual(63);
      expect(dbNames(s).dev).toMatch(/^[a-z0-9_]+$/);
    }
  });
});

test('dbNames builds dev and test names', () => {
  expect(dbNames('main')).toEqual({ dev: 'barakah_dev_main', test: 'barakah_test_main' });
});

test('parseWorktreeList returns paths in order', () => {
  const text =
    'worktree E:/x/a\nHEAD abc\nbranch refs/heads/develop\n\nworktree E:/x/b\nHEAD def\ndetached\n';
  expect(parseWorktreeList(text)).toEqual(['E:/x/a', 'E:/x/b']);
});

test('staleDatabases lists databases of removed worktrees only', async () => {
  const { staleDatabases } = await import('./worktree.mjs');
  expect(
    staleDatabases(
      ['barakah_dev_main', 'barakah_dev_old', 'barakah_test_old', 'barakah_dev_live', 'postgres'],
      ['live'],
    ),
  ).toEqual(['barakah_dev_old', 'barakah_test_old']);
});
