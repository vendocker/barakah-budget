import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { describe, expect, test } from 'vitest';
import { pickPortOffset, portsFor, readClaimedOffsets } from './ports.mjs';

describe('ports', () => {
  test('portsFor applies the +10 offset', () => {
    expect(portsFor(0)).toEqual({ web: 3000, api: 4000 });
    expect(portsFor(2)).toEqual({ web: 3020, api: 4020 });
  });

  test('pickPortOffset skips claimed and busy', async () => {
    const busy = new Set([3020]);
    expect(await pickPortOffset([1], async (p) => !busy.has(p))).toBe(3);
  });

  test('pickPortOffset gives up after 50 tries', async () => {
    await expect(pickPortOffset([], async () => false)).rejects.toThrow(/free port/i);
  });

  test('readClaimedOffsets reads api PORT from each worktree', () => {
    const root = mkdtempSync(path.join(tmpdir(), 'bb-'));
    const a = path.join(root, 'a');
    const b = path.join(root, 'b');
    mkdirSync(path.join(a, 'apps/api'), { recursive: true });
    mkdirSync(path.join(b, 'apps/api'), { recursive: true });
    writeFileSync(path.join(a, 'apps/api/.env'), 'PORT=4010\n');
    writeFileSync(path.join(b, 'apps/api/.env'), 'PORT=4030\n');
    expect(readClaimedOffsets([a, b, path.join(root, 'missing')])).toEqual([1, 3]);
  });
});
