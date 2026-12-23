#!/usr/bin/env node
// `pnpm worktree:clean`: drop dev/test databases left behind by deleted worktrees. `--yes` skips the prompt.
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { createInterface } from 'node:readline/promises';
import { existsSync } from 'node:fs';
import { adminUrlFrom, databaseNameFrom, dropDatabases, listDatabases } from './lib/db.mjs';
import { parseEnvFile } from './lib/env-files.mjs';
import { repoContext } from './lib/repo.mjs';
import { staleDatabases, worktreeSlug } from './lib/worktree.mjs';

const ctx = repoContext();
const env = parseEnvFile(readFileSync(path.join(ctx.mainRoot, 'apps/api/.env'), 'utf8'));
const devUrl = env.get('DATABASE_URL');
if (!devUrl) {
  console.error(
    'DATABASE_URL missing in the main checkout apps/api/.env. Run `pnpm run setup` first.',
  );
  process.exit(1);
}
const admin = adminUrlFrom(devUrl);
const live = ctx.worktrees.map((w) => worktreeSlug(w, ctx.mainRoot));
// Databases a live worktree's env file points at stay, even if the folder was renamed or moved.
const referenced = ctx.worktrees.flatMap((w) => {
  const file = path.join(w, 'apps/api/.env');
  if (!existsSync(file)) return [];
  const e = parseEnvFile(readFileSync(file, 'utf8'));
  return ['DATABASE_URL', 'DATABASE_URL_TEST']
    .map((k) => e.get(k))
    .filter(Boolean)
    .map((u) => databaseNameFrom(u));
});
const stale = staleDatabases(await listDatabases(admin, 'barakah_'), live, referenced);

if (stale.length === 0) {
  console.log('No stale worktree databases.');
  process.exit(0);
}
console.log(`Databases of removed worktrees:\n${stale.map((d) => `  - ${d}`).join('\n')}`);
if (!process.argv.includes('--yes')) {
  const rl = createInterface({ input: process.stdin, output: process.stdout });
  const answer = await rl.question('Drop them permanently? [y/N] ');
  rl.close();
  if (!/^y(es)?$/i.test(answer.trim())) {
    console.log('Nothing dropped.');
    process.exit(0);
  }
}
await dropDatabases(admin, stale);
console.log(
  `Dropped ${stale.length} database(s). Run \`git worktree prune\` to tidy git's records too.`,
);
