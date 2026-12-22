const BREAKING = /^[a-z]+(\([^)]*\))?!:|(^|\n)BREAKING[ -]CHANGE:/;
const FEAT = /^feat(\([^)]*\))?:/;

/**
 * Next release tag from conventional commit messages since the last tag.
 * Breaking -> major (minor while major is 0), feat -> minor, anything else -> patch.
 * @param {string | null} lastTag e.g. "v1.2.3"
 * @param {string[]} commitMessages
 */
export function nextVersion(lastTag, commitMessages) {
  if (!lastTag) return 'v0.1.0';
  const m = /^v?(\d+)\.(\d+)\.(\d+)$/.exec(lastTag);
  if (!m) throw new Error(`Last tag is not SemVer: ${lastTag}`);
  let [major, minor, patch] = m.slice(1).map(Number);
  if (commitMessages.some((c) => BREAKING.test(c))) {
    if (major === 0) [minor, patch] = [minor + 1, 0];
    else [major, minor, patch] = [major + 1, 0, 0];
  } else if (commitMessages.some((c) => FEAT.test(c))) {
    [minor, patch] = [minor + 1, 0];
  } else {
    patch += 1;
  }
  return `v${major}.${minor}.${patch}`;
}
