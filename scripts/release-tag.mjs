#!/usr/bin/env node
// `pnpm release:tag`: on an up-to-date main, propose the next SemVer tag from conventional commits,
// then create and push it after confirmation (`--yes` skips the prompt). Pushing the tag starts the release.
import { createInterface } from 'node:readline/promises';
import { capture, run } from './lib/exec.mjs';
import { nextVersion } from './lib/semver.mjs';

function die(msg) {
  console.error(msg);
  process.exit(1);
}

if (capture('git', ['branch', '--show-current']) !== 'main')
  die('Switch to main first: `git switch main && git pull`.');
if (capture('git', ['status', '--porcelain'])) die('Working tree is not clean.');
run('git', ['fetch', '--tags', 'origin']);
const behind = capture('git', ['rev-list', '--count', 'HEAD..origin/main']);
if (behind && behind !== '0')
  die(`main is ${behind} commit(s) behind origin/main. Run \`git pull\`.`);

const lastTag = capture('git', ['describe', '--tags', '--abbrev=0', '--match', 'v*']);
const range = lastTag ? `${lastTag}..HEAD` : 'HEAD';
const messages = (capture('git', ['log', range, '--format=%B%x00']) ?? '')
  .split('\0')
  .map((m) => m.trim())
  .filter(Boolean);
if (lastTag && messages.length === 0) die(`No commits since ${lastTag}.`);

const version = nextVersion(lastTag, messages);
console.log(`Last tag: ${lastTag ?? '(none)'}\nCommits since:`);
for (const m of messages) console.log(`  - ${m.split('\n')[0]}`);
console.log(`\nProposed tag: ${version}`);

if (!process.argv.includes('--yes')) {
  const rl = createInterface({ input: process.stdin, output: process.stdout });
  const answer = await rl.question(
    `Create and push ${version}? This starts the production release. [y/N] `,
  );
  rl.close();
  if (!/^y(es)?$/i.test(answer.trim())) die('Cancelled.');
}
run('git', ['tag', '-a', version, '-m', `Release ${version}`]);
run('git', ['push', 'origin', version]);
console.log(`Pushed ${version}. Watch the Release workflow on GitHub.`);
