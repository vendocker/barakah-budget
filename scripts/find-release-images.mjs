#!/usr/bin/env node
// Used by release.yml: find the tested `sha-<commit>` images a tag promotes.
// Usage: node scripts/find-release-images.mjs <tag-commit> <registry-prefix e.g. ghcr.io/owner>
// Prints the source sha and writes `sha=<sha>` to $GITHUB_OUTPUT when set.
import { appendFileSync } from 'node:fs';
import { capture } from './lib/exec.mjs';
import { selectReleaseSource } from './lib/release-images.mjs';

const [commit = 'HEAD', registry] = process.argv.slice(2);
if (!registry) {
  console.error('Usage: find-release-images.mjs <tag-commit> <registry-prefix>');
  process.exit(2);
}

const [, ...parents] = (capture('git', ['rev-list', '--parents', '-n', '1', commit]) ?? '').split(
  ' ',
);
const tagTree = capture('git', ['rev-parse', `${commit}^{tree}`]) ?? '';
const parentTrees = Object.fromEntries(
  parents.map((p) => [p, capture('git', ['rev-parse', `${p}^{tree}`])]),
);

const result = selectReleaseSource({ parents, tagTree, parentTrees });
if ('error' in result) {
  console.error(`::error::${result.error}`);
  process.exit(1);
}

for (const image of ['barakah-api', 'barakah-web', 'barakah-site', 'barakah-docs']) {
  const ref = `${registry}/${image}:sha-${result.sha}`;
  if (capture('docker', ['manifest', 'inspect', ref]) === null) {
    console.error(
      `::error::Image ${ref} does not exist. Only commits built by CI (develop pushes, hotfix PRs) can be released.`,
    );
    process.exit(1);
  }
}

console.log(result.sha);
if (process.env.GITHUB_OUTPUT) appendFileSync(process.env.GITHUB_OUTPUT, `sha=${result.sha}\n`);
