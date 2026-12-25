import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { expect, test } from 'vitest';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');

function markdownFiles(dir) {
  return readdirSync(dir).flatMap((name) => {
    const p = path.join(dir, name);
    if (statSync(p).isDirectory()) return name === 'superpowers' ? [] : markdownFiles(p);
    return name.endsWith('.md') ? [p] : [];
  });
}

const files = [
  ...['README.md', 'CONTRIBUTING.md', 'SECURITY.md', 'CODE_OF_CONDUCT.md'].map((f) =>
    path.join(root, f),
  ),
  path.join(root, '.github/pull_request_template.md'),
  ...markdownFiles(path.join(root, 'docs')),
];

test.each(files.map((f) => [path.relative(root, f), f]))(
  'relative links resolve in %s',
  (_name, file) => {
    const text = readFileSync(file, 'utf8').replace(/```[\s\S]*?```/g, '');
    const broken = [];
    for (const [, target] of text.matchAll(/\]\(([^)\s]+)\)/g)) {
      if (/^(https?:|mailto:|#)/.test(target)) continue;
      const resolved = path.resolve(path.dirname(file), target.split('#')[0]);
      if (!existsSync(resolved)) broken.push(target);
    }
    expect(broken).toEqual([]);
  },
);

test.each(
  files
    .filter((f) => f.includes(`${path.sep}docs${path.sep}`))
    .map((f) => [path.relative(root, f), f]),
)('published doc %s does not link into docs/superpowers', (_name, file) => {
  const links = [...readFileSync(file, 'utf8').matchAll(/\]\(([^)\s]+)\)/g)].map((m) => m[1]);
  expect(
    links.filter(
      (link) =>
        !/^(https?:|mailto:|#)/.test(link) &&
        path
          .resolve(path.dirname(file), link.split('#')[0])
          .includes(`${path.sep}docs${path.sep}superpowers`),
    ),
  ).toEqual([]);
});
