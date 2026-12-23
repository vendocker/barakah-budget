import { describe, expect, test } from 'vitest';
import { displayNameFor } from './users.service.js';

describe('displayNameFor', () => {
  test('uses the name, trimmed', () => {
    expect(displayNameFor({ name: '  Nadia ' })).toBe('Nadia');
    expect(displayNameFor({ name: 'Nadia', email: 'karim@example.com' })).toBe('Nadia');
  });

  test('falls back to the part of the email before the @', () => {
    expect(displayNameFor({ email: 'karim@example.com' })).toBe('karim');
    expect(displayNameFor({ name: '   ', email: 'karim@example.com' })).toBe('karim');
  });

  test("falls back to 'User'", () => {
    expect(displayNameFor({})).toBe('User');
    expect(displayNameFor({ name: null, email: null })).toBe('User');
  });
});
