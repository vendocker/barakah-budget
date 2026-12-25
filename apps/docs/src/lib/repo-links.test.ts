import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { repoLinkFor } from './repo-links';

const root = path.resolve('/r');
const opts = {
  repoRoot: root,
  docsDir: path.join(root, 'docs'),
  repo: { url: 'https://github.com/o/r', branch: 'develop' },
};

describe('repoLinkFor', () => {
  it('rewrites a link leaving docs to GitHub', () => {
    expect(
      repoLinkFor(path.join(root, 'docs/runbooks/rotate-secrets.md'), '../../SECURITY.md', opts),
    ).toBe('https://github.com/o/r/blob/develop/SECURITY.md');
  });

  it('keeps anchors on rewritten links', () => {
    expect(repoLinkFor(path.join(root, 'docs/a.md'), '../README.md#languages', opts)).toBe(
      'https://github.com/o/r/blob/develop/README.md#languages',
    );
  });

  it.each(['database.md', 'adr/README.md', '#top', 'https://x.y', 'mailto:a@b.c'])(
    'leaves %s alone',
    (href) => expect(repoLinkFor(path.join(root, 'docs/a.md'), href, opts)).toBeNull(),
  );
});
