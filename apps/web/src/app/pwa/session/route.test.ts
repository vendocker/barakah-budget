import { SESSION_COOKIE_NAME } from '@barakah/shared';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { GET } from './route';

const request = vi.hoisted(() => ({
  jar: new Map<string, { value: string }>(),
}));

vi.mock('next/headers', () => ({
  cookies: async () => request.jar,
}));

vi.mock('../../../config/env', () => ({
  loadWebEnv: () => ({ API_INTERNAL_URL: 'http://api/api' }),
}));

vi.mock('../../../lib/api-client', () => ({
  apiRequest: vi.fn(),
}));

import { apiRequest } from '../../../lib/api-client';

beforeEach(() => {
  request.jar.clear();
  vi.resetAllMocks();
});

afterEach(() => vi.restoreAllMocks());

test('rejects requests without a session cookie', async () => {
  const response = await GET();

  expect(response.status).toBe(401);
  expect(response.headers.get('cache-control')).toBe('no-store');
  expect(apiRequest).not.toHaveBeenCalled();
});

test('verifies an authenticated session through the existing API', async () => {
  request.jar.set(SESSION_COOKIE_NAME, { value: 'session-token' });

  vi.mocked(apiRequest).mockResolvedValue({
    ok: true,
    data: { id: 'user-1' },
  });

  const response = await GET();

  expect(response.status).toBe(204);
  expect(response.headers.get('cache-control')).toBe('no-store');

  expect(apiRequest).toHaveBeenCalledWith('http://api/api', '/auth/me', expect.anything(), {
    cookie: `${SESSION_COOKIE_NAME}=session-token`,
  });
});

test('rejects an expired session', async () => {
  request.jar.set(SESSION_COOKIE_NAME, { value: 'expired' });

  vi.mocked(apiRequest).mockResolvedValue({
    ok: false,
    status: 401,
    message: 'Unauthorized',
  });

  const response = await GET();

  expect(response.status).toBe(401);
  expect(response.headers.get('cache-control')).toBe('no-store');
});

test('does not verify a session when the API is unavailable', async () => {
  request.jar.set(SESSION_COOKIE_NAME, { value: 'session-token' });

  vi.mocked(apiRequest).mockResolvedValue({
    ok: false,
    status: 0,
    message: 'Offline',
  });

  const response = await GET();

  expect(response.status).toBe(503);
  expect(response.headers.get('cache-control')).toBe('no-store');
});
