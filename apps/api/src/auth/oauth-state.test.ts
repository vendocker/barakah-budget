import { expect, test } from 'vitest';
import { openState, sealState } from './oauth-state.js';

const state = { state: 's1', next: '/invite/abc', locale: 'en' as const };

test('gives back what was sealed with the same key', () => {
  expect(openState(sealState(state, 'key', 1000), 'key', 999)).toEqual(state);
});

test('refuses another key, a changed value, an expired one and nonsense', () => {
  const sealed = sealState(state, 'key', 1000);
  expect(openState(sealed, 'other', 999)).toBeNull();
  const [, mac] = sealed.split('.');
  const forged = Buffer.from(JSON.stringify({ ...state, exp: 1000, next: '/x' }));
  expect(openState(`${forged.toString('base64url')}.${mac}`, 'key', 999)).toBeNull();
  expect(openState(sealed, 'key', 1000)).toBeNull();
  for (const bad of [undefined, '', 'a', 'a.b', '.']) expect(openState(bad, 'key', 0)).toBeNull();
});
