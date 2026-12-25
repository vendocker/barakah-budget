import { afterEach, describe, expect, test, vi } from 'vitest';
import { z } from 'zod';
import { apiRequest } from './api-client';

const Schema = z.object({ id: z.string() });

function mockFetch(status: number, body: unknown) {
  const fn = vi.fn().mockResolvedValue(
    new Response(body === undefined ? null : JSON.stringify(body), {
      status,
      headers: { 'content-type': 'application/json' },
    }),
  );
  vi.stubGlobal('fetch', fn);
  return fn;
}

afterEach(() => vi.unstubAllGlobals());

describe('apiRequest', () => {
  test('sends JSON with credentials and parses the response', async () => {
    const fetch = mockFetch(201, { id: 'x', extra: 1 });
    const r = await apiRequest('http://api/api/', '/things', Schema, {
      method: 'POST',
      body: { a: 1 },
    });
    expect(r).toEqual({ ok: true, data: { id: 'x' } });
    expect(fetch).toHaveBeenCalledWith('http://api/api/things', {
      method: 'POST',
      credentials: 'include',
      headers: { 'content-type': 'application/json' },
      body: '{"a":1}',
      cache: 'no-store',
    });
  });

  test('204 is ok with no data', async () => {
    mockFetch(204, undefined);
    expect(await apiRequest('http://api', '/x', null, { method: 'DELETE' })).toEqual({
      ok: true,
      data: null,
    });
  });

  test('surfaces the message and field errors from a 400', async () => {
    mockFetch(400, { message: 'Validation failed', errors: { email: ['Invalid email'] } });
    expect(await apiRequest('http://api', '/x', Schema)).toEqual({
      ok: false,
      status: 400,
      message: 'Validation failed',
      errors: { email: ['Invalid email'] },
    });
  });

  test('passes on the code that says what went wrong', async () => {
    mockFetch(400, { message: 'This link no longer works.', code: 'link_invalid' });
    expect(await apiRequest('http://api', '/x', Schema)).toEqual({
      ok: false,
      status: 400,
      message: 'This link no longer works.',
      code: 'link_invalid',
    });
  });

  test('a network failure is a friendly error, not a throw', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('fetch failed')));
    const r = await apiRequest('http://api', '/x', Schema);
    expect(r).toMatchObject({ ok: false, status: 0 });
  });

  test('an unexpected response shape is an error', async () => {
    mockFetch(200, { nope: true });
    expect(await apiRequest('http://api', '/x', Schema)).toMatchObject({ ok: false, status: 200 });
  });
});
