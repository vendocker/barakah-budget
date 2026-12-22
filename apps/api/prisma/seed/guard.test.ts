import { describe, expect, test } from 'vitest';
import { assertDemoAllowed } from './guard.js';

describe('assertDemoAllowed', () => {
  test.each(['development', 'staging', 'test'])('allows %s', (e) => {
    expect(() => assertDemoAllowed(e)).not.toThrow();
  });

  test.each(['production', 'Production', '', undefined, 'prod'])('refuses %s', (e) => {
    expect(() => assertDemoAllowed(e)).toThrow(/demo seed/i);
  });
});
