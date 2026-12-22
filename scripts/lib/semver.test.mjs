import { expect, test } from 'vitest';
import { nextVersion } from './semver.mjs';

test('nextVersion bumps by conventional commit type', () => {
  expect(nextVersion('v1.2.3', ['fix: a'])).toBe('v1.2.4');
  expect(nextVersion('v1.2.3', ['feat: b', 'fix: a'])).toBe('v1.3.0');
  expect(nextVersion('v1.2.3', ['feat!: c'])).toBe('v2.0.0');
  expect(nextVersion('v1.2.3', ['fix(api)!: d'])).toBe('v2.0.0');
  expect(nextVersion('v1.2.3', ['chore: x\n\nBREAKING CHANGE: y'])).toBe('v2.0.0');
  expect(nextVersion('v0.4.0', ['feat!: c'])).toBe('v0.5.0');
  expect(nextVersion(null, [])).toBe('v0.1.0');
});
