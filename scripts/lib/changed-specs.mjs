const SPEC = /^apps\/api\/test\/.+\.e2e-spec\.ts$/;

/**
 * Backend e2e specs among changed paths that still exist on disk, normalised and sorted.
 * @param {string[]} changedPaths repo-relative paths, any slash style
 * @param {(p: string) => boolean} exists
 */
export function selectChangedE2eSpecs(changedPaths, exists) {
  const out = new Set();
  for (const raw of changedPaths) {
    const p = raw.trim().replace(/\\/g, '/');
    if (SPEC.test(p) && exists(p)) out.add(p);
  }
  return [...out].sort();
}
