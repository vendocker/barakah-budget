import { SESSION_COOKIE_NAME } from '@barakah/shared';
import { cookies, headers } from 'next/headers';
import { redirect } from 'next/navigation';
import type { z } from 'zod';
import { loadWebEnv } from '../config/env';
import { type ApiRequestOptions, type ApiResult, apiRequest } from './api-client';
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
  const res = await serverRequest(path, schema);
  if (res.ok) return res.data as z.output<S>;
  throw new Error(`API ${path} failed (${res.status}): ${res.message}`);
}

/**
 * Server actions: calls the API as the signed-in user and gives back what it answered.
 * Redirects to /signin when signed out.
 */
export async function serverRequest<S extends z.ZodType | null>(
  path: string,
  schema: S,
  options: Omit<ApiRequestOptions, 'cookie'> = {},
): Promise<ApiResult<S extends z.ZodType ? z.output<S> : null>> {
  const token = (await cookies()).get(SESSION_COOKIE_NAME)?.value;
  if (!token) return toSignIn();
  const res = await apiRequest(loadWebEnv().API_INTERNAL_URL, path, schema, {
    ...options,
    cookie: `${SESSION_COOKIE_NAME}=${encodeURIComponent(token)}`,
  });
  return !res.ok && res.status === 401 ? toSignIn() : res;
}
