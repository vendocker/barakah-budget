import { SESSION_COOKIE_NAME } from '@barakah/shared';
import { NextRequest } from 'next/server';
import { expect, test } from 'vitest';
import { PATH_HEADER } from './lib/signin-path';
import { proxy } from './proxy';

const visit = (path: string, headers: Record<string, string> = {}) =>
  proxy(new NextRequest(`https://b.example${path}`, { headers }));

test('a signed-out visitor goes to the sign-in page, which knows where they were going', () => {
  expect(visit('/invite/abc?x=1&y=2').headers.get('location')).toBe(
    'https://b.example/signin?next=%2Finvite%2Fabc%3Fx%3D1%26y%3D2',
  );
});

test('a visitor with a session goes on, and the page learns its own address', () => {
  const res = visit('/ledger/personal/plan?m=2027-01-01', {
    cookie: `${SESSION_COOKIE_NAME}=t`,
    [PATH_HEADER]: '/made-up',
  });
  expect(res.headers.get('location')).toBeNull();
  expect(res.headers.get(`x-middleware-request-${PATH_HEADER}`)).toBe(
    '/ledger/personal/plan?m=2027-01-01',
  );
});

test('a save by someone signed out reaches its action, which sends them to sign in', () => {
  const res = visit('/ledger/personal/income?m=2027-01-01', {
    'next-action': 'abc',
    [PATH_HEADER]: '/made-up',
  });
  expect(res.headers.get('location')).toBeNull();
  expect(res.headers.get(`x-middleware-request-${PATH_HEADER}`)).toBe(
    '/ledger/personal/income?m=2027-01-01',
  );
});
