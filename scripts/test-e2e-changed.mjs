#!/usr/bin/env node
// `pnpm test:e2e:changed`: run only backend e2e specs added or modified on this branch vs origin/develop.
import { existsSync } from 'node:fs';
import path from 'node:path';
import { selectChangedE2eSpecs } from './lib/changed-specs.mjs';
import { capture } from './lib/exec.mjs';
import { gatherChangedPaths } from './lib/git.mjs';
import { resolvePnpm, runPnpm } from './lib/pnpm.mjs';

const root = capture('git', ['rev-parse', '--show-toplevel']);
if (!root) {
  console.error('Not inside a git checkout.');
  process.exit(1);
}

try {
  const { ref, paths } = gatherChangedPaths('origin/develop', root);
  const specs = selectChangedE2eSpecs(paths, (p) => existsSync(path.join(root, p)));
  if (specs.length === 0) {
    console.log(`No new or modified e2e specs vs ${ref}.`);
    process.exit(0);
  }
  console.log(
    `Running ${specs.length} changed e2e spec(s):\n${specs.map((s) => `  - ${s}`).join('\n')}\n`,
  );
  const pnpm = resolvePnpm();
  if (!pnpm) throw new Error('pnpm is not available. Run `corepack enable`.');
  const rel = specs.map((s) => s.replace(/^apps\/api\//, ''));
  runPnpm(pnpm, ['--filter', '@barakah/api', 'test:e2e', ...rel], { cwd: root });
} catch (err) {
  console.error(err instanceof Error ? err.message : err);
  process.exit(1);
}
