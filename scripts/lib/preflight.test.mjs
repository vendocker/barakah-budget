import { describe, expect, test } from 'vitest';
import { checkNode, checkPnpm, parseNvmrc } from './preflight.mjs';

describe('preflight', () => {
  test('parseNvmrc reads the major version', () => {
    expect(parseNvmrc('22\n')).toBe(22);
    expect(parseNvmrc('v22.14.0')).toBe(22);
  });

  test('checkNode rejects an older major and names the required one', () => {
    const r = checkNode('v20.11.0', 22);
    expect(r.ok).toBe(false);
    expect(r.message).toContain('22');
  });

  test('checkNode accepts the pinned major', () => {
    expect(checkNode('v22.14.0', 22)).toEqual({ ok: true });
  });

  test('checkPnpm compares the major from packageManager', () => {
    expect(checkPnpm('10.34.10', 'pnpm@10.34.10').ok).toBe(true);
    expect(checkPnpm('9.1.0', 'pnpm@10.34.10').ok).toBe(false);
  });
});
