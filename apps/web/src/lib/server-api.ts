import { SESSION_COOKIE_NAME } from '@barakah/shared';
import { cookies, headers } from 'next/headers';
import { redirect } from 'next/navigation';
import type { z } from 'zod';
import { loadWebEnv } from '../config/env';
import { apiRequest } from './api-client';
import { PATH_HEADER, signInPath } from './signin-path';

/** Signed out, or the session ended: sign in and come back to this page. */
const toSignIn = async () => redirect(signInPath((await headers()).get(PATH_HEADER)));

/**
 * Server components: GET from the API as the signed-in user (forwards the session cookie).
 * Redirects to /signin when signed out; throws on other failures (shown by the error boundary).
 */
export async function serverGet<S extends z.ZodType>(
  path: string,
  schema: S,
): Promise<z.output<S>> {
  const token = (await cookies()).get(SESSION_COOKIE_NAME)?.value;
  if (!token) return toSignIn();
  const env = loadWebEnv();
  const res = await apiRequest(env.API_INTERNAL_URL, path, schema, {
    cookie: `${SESSION_COOKIE_NAME}=${encodeURIComponent(token)}`,
  });
  if (res.ok) return res.data as z.output<S>;
  if (res.status === 401) return toSignIn();
  throw new Error(`API ${path} failed (${res.status}): ${res.message}`);
}
