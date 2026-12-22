import { describe, expect, test } from 'vitest';
import { mergeEnv, parseEnvFile } from './env-files.mjs';

describe('env files', () => {
  test('parseEnvFile ignores comments and blank lines', () => {
    expect(parseEnvFile('# c\n\nA=1\nB = two\nC="x=y"\n')).toEqual(
      new Map([
        ['A', '1'],
        ['B', 'two'],
        ['C', 'x=y'],
      ]),
    );
  });

  test('mergeEnv creates from example with overrides', () => {
    const r = mergeEnv(null, '# hi\nA=1\nB=2\n', { B: 'x' });
    expect(r.text).toBe('# hi\nA=1\nB=x\n');
    expect(r.addedKeys).toEqual(['A', 'B']);
  });

  test('mergeEnv keeps existing values', () => {
    const first = mergeEnv('A=custom\n', 'A=1\nB=2\n', { A: 'override' });
    expect(first.text).toContain('A=custom');
    expect(first.text).toContain('B=2');
    expect(first.text).not.toContain('override');
    expect(first.addedKeys).toEqual(['B']);
    const second = mergeEnv(first.text, 'A=1\nB=2\n', {});
    expect(second.addedKeys).toEqual([]);
    expect(second.text).toBe(first.text);
  });

  test('mergeEnv handles a file without trailing newline', () => {
    expect(mergeEnv('A=1', 'A=1\nB=2\n', {}).text).toBe('A=1\nB=2\n');
  });
});
