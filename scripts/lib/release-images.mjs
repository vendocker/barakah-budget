/**
 * Decide which tested build a release tag promotes. Releases never rebuild: the tag must sit on the
 * merge commit into main, and the merged branch head (second parent) must have exactly the same tree.
 * @param {{ parents: string[], tagTree: string, parentTrees: Record<string, string> }} input
 * @returns {{ sha: string } | { error: string }}
 */
export function selectReleaseSource({ parents, tagTree, parentTrees }) {
  if (parents.length !== 2) {
    return {
      error:
        'The tag must point at the merge commit of develop (or hotfix/*) into main. ' +
        'Merge the release PR with a merge commit, then tag that commit.',
    };
  }
  const source = parents[1];
  if (parentTrees[source] !== tagTree) {
    return {
      error:
        `The tagged tree differs from ${source.slice(0, 7)}, the branch head that CI built and staging tested. ` +
        'Refusing to ship an untested build: merge main back into develop, let staging deploy, then release again.',
    };
  }
  return { sha: source };
}
