import { describe, expect, test } from 'vitest';
import { selectReleaseSource } from './release-images.mjs';

describe('selectReleaseSource', () => {
  test('rejects a tag that is not on a merge commit', () => {
    expect(selectReleaseSource({ parents: ['a'], tagTree: 't', parentTrees: { a: 't' } })).toEqual({
      error: expect.stringMatching(/merge commit/),
    });
  });

  test('promotes the second parent when trees match', () => {
    expect(
      selectReleaseSource({
        parents: ['main1', 'dev2'],
        tagTree: 't',
        parentTrees: { main1: 'x', dev2: 't' },
      }),
    ).toEqual({ sha: 'dev2' });
  });

  test('rejects when the merged tree differs from what was tested', () => {
    expect(
      selectReleaseSource({
        parents: ['main1', 'dev2'],
        tagTree: 't',
        parentTrees: { main1: 'x', dev2: 'y' },
      }),
    ).toEqual({ error: expect.stringMatching(/tree/) });
  });
});
