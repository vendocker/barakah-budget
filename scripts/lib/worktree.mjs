import { createHash } from 'node:crypto';
import path from 'node:path';

/** Worktree naming: one database pair per worktree, derived from its folder name. */

/** Normalised absolute path used for comparisons and hashing (case-insensitive on Windows drives). */
function normPath(p) {
  const n = path.resolve(p).replace(/\\/g, '/').replace(/\/+$/, '');
  return /^[A-Za-z]:/.test(n) || process.platform === 'win32' ? n.toLowerCase() : n;
}

export function samePath(a, b) {
  return normPath(a) === normPath(b);
}

/**
 * Postgres-safe, unique slug for a worktree: lowercase [a-z0-9_], at most 47 chars.
 * Readable part from the folder name plus a short hash of the full path, so names that differ only
 * in case, separators or script (e.g. Bengali) never share databases.
 * @param {string} worktreeRoot
 * @param {string} mainRoot the main checkout (first entry of `git worktree list`)
 */
export function worktreeSlug(worktreeRoot, mainRoot) {
  if (samePath(worktreeRoot, mainRoot)) return 'main';
  const base = path.basename(worktreeRoot.replace(/[\\/]+$/, ''));
  let readable = base
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '');
  if (!readable) readable = 'wt';
  if (/^\d/.test(readable)) readable = `w_${readable}`;
  readable = readable.slice(0, 40).replace(/_+$/, '');
  const hash = createHash('sha256').update(normPath(worktreeRoot)).digest('hex').slice(0, 6);
  return `${readable}_${hash}`;
}

/** Every worktree path except this checkout (compared by path, never by slug). */
export function otherWorktrees(allPaths, selfPath) {
  return allPaths.filter((p) => !samePath(p, selfPath));
}

/** @param {string} slug */
export function dbNames(slug) {
  return { dev: `barakah_dev_${slug}`, test: `barakah_test_${slug}` };
}

/** @param {string} porcelain output of `git worktree list --porcelain` */
export function parseWorktreeList(porcelain) {
  return porcelain
    .split(/\r?\n/)
    .filter((l) => l.startsWith('worktree '))
    .map((l) => l.slice('worktree '.length).trim());
}

const DB_PATTERN = /^barakah_(dev|test)_([a-z0-9_]+)$/;

/**
 * Databases belonging to worktrees that no longer exist (never the main checkout's).
 * @param {string[]} existing database names on the server
 * @param {string[]} liveSlugs slugs of current worktrees
 * @param {string[]} [keepNames] database names current worktrees' env files point at (survives renames)
 */
export function staleDatabases(existing, liveSlugs, keepNames = []) {
  const live = new Set(['main', ...liveSlugs]);
  const keep = new Set(keepNames);
  return existing.filter((name) => {
    const m = DB_PATTERN.exec(name);
    return m !== null && !live.has(m[2]) && !keep.has(name);
  });
}
