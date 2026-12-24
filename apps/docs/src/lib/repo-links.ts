import path from 'node:path';

export type RepoLinkOptions = {
  repoRoot: string;
  docsDir: string;
  repo: { url: string; branch: string };
};

export function repoLinkFor(fromFile: string, href: string, opts: RepoLinkOptions): string | null {
  if (!href || href.startsWith('#') || /^[a-z][a-z\d+.-]*:/i.test(href) || href.startsWith('//')) {
    return null;
  }

  const hashAt = href.indexOf('#');
  const pathAndQuery = hashAt < 0 ? href : href.slice(0, hashAt);
  const hash = hashAt < 0 ? '' : href.slice(hashAt);
  const queryAt = pathAndQuery.indexOf('?');
  const relativeHref = queryAt < 0 ? pathAndQuery : pathAndQuery.slice(0, queryAt);
  if (!relativeHref) return null;

  const fromAbsolute = path.isAbsolute(fromFile)
    ? fromFile
    : fromFile.startsWith('docs/')
      ? path.resolve(opts.repoRoot, fromFile)
      : path.resolve(fromFile);
  const target = path.resolve(path.dirname(fromAbsolute), decodeURIComponent(relativeHref));
  const relativeToDocs = path.relative(path.resolve(opts.docsDir), target);
  if (!relativeToDocs.startsWith('..') && !path.isAbsolute(relativeToDocs)) return null;

  const relativeToRepo = path.relative(path.resolve(opts.repoRoot), target);
  if (relativeToRepo.startsWith('..') || path.isAbsolute(relativeToRepo)) return null;

  const githubPath = relativeToRepo.split(path.sep).map(encodeURIComponent).join('/');
  return `${opts.repo.url.replace(/\/$/, '')}/blob/${opts.repo.branch}/${githubPath}${hash}`;
}

type LinkNode = { type?: string; url?: string; children?: LinkNode[] };

export function remarkRepoLinks(opts: RepoLinkOptions) {
  return (tree: LinkNode, file: { path?: string }) => {
    const visit = (node: LinkNode) => {
      if (node.type === 'link' && node.url && file.path) {
        node.url = repoLinkFor(file.path, node.url, opts) ?? node.url;
      }
      node.children?.forEach(visit);
    };
    visit(tree);
  };
}
