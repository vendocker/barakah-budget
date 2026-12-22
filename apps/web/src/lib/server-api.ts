import { SESSION_COOKIE_NAME } from '@barakah/shared';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import type { z } from 'zod';
import { loadWebEnv } from '../config/env';
import { apiRequest } from './api-client';

/**
 * Server components: GET from the API as the signed-in user (forwards the session cookie).
 * Redirects to /login when signed out; throws on other failures (shown by the error boundary).
 */
export async function serverGet<S extends z.ZodType>(
  path: string,
  schema: S,
): Promise<z.output<S>> {
  const token = (await cookies()).get(SESSION_COOKIE_NAME)?.value;
  if (!token) redirect('/login');
  const env = loadWebEnv();
  const res = await apiRequest(env.API_INTERNAL_URL, path, schema, {
    cookie: `${SESSION_COOKIE_NAME}=${encodeURIComponent(token)}`,
  });
  if (res.ok) return res.data as z.output<S>;
  if (res.status === 401) redirect('/login');
  throw new Error(`API ${path} failed (${res.status}): ${res.message}`);
}
