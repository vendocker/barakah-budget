import { describe, expect, test } from 'vitest';
import { hashPassword, verifyPassword } from './password.js';

describe('password hashing', () => {
  test('argon2id hash verifies the right password only', async () => {
    const hash = await hashPassword('correct horse');
    expect(hash).toMatch(/^\$argon2id\$/);
    expect(hash).not.toContain('correct horse');
    expect(await verifyPassword(hash, 'correct horse')).toBe(true);
    expect(await verifyPassword(hash, 'Correct horse')).toBe(false);
  });

  test('same password hashes differently (salted)', async () => {
    expect(await hashPassword('pw-pw-pw')).not.toBe(await hashPassword('pw-pw-pw'));
  });

  test('a malformed stored hash fails closed', async () => {
    expect(await verifyPassword('not-a-hash', 'anything')).toBe(false);
  });
});
