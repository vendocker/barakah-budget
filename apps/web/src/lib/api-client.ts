import type { z } from 'zod';

export type ApiError = {
  ok: false;
  /** HTTP status; 0 when the API could not be reached. */
  status: number;
  message: string;
  /** Says what went wrong, for code to act on, e.g. `link_invalid`. */
  code?: string;
  /** Per-field messages from a 400. */
  errors?: Record<string, string[]>;
};
export type ApiResult<T> = { ok: true; data: T } | ApiError;

export interface ApiRequestOptions {
  method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
  body?: unknown;
  /** Server side only: the Cookie header to forward to the API. */
  cookie?: string;
}

type Output<S> = S extends z.ZodType ? z.output<S> : null;

/**
 * Calls the API and validates the response with `schema` (null when no body is expected).
 * Never throws: failures come back as { ok: false } with a message fit to show people.
 */
export async function apiRequest<S extends z.ZodType | null>(
  baseUrl: string,
  path: string,
  schema: S,
  options: ApiRequestOptions = {},
): Promise<ApiResult<Output<S>>> {
  const headers: Record<string, string> = {};
  if (options.body !== undefined) headers['content-type'] = 'application/json';
  if (options.cookie) headers.cookie = options.cookie;

  let res: Response;
  try {
    res = await fetch(`${baseUrl.replace(/\/+$/, '')}${path}`, {
      method: options.method ?? 'GET',
      credentials: 'include',
      headers,
      ...(options.body !== undefined ? { body: JSON.stringify(options.body) } : {}),
      cache: 'no-store',
    });
  } catch {
    return { ok: false, status: 0, message: 'Could not reach the server. Check your connection.' };
  }

  const body: unknown = res.status === 204 ? null : await res.json().catch(() => null);
  if (!res.ok) return toError(res.status, body);
  if (schema === null) return { ok: true, data: null as Output<S> };
  const parsed = schema.safeParse(body);
  return parsed.success
    ? { ok: true, data: parsed.data as Output<S> }
    : { ok: false, status: res.status, message: 'Unexpected response from the server.' };
}

function toError(status: number, body: unknown): ApiError {
  const b = (body ?? {}) as { message?: unknown; code?: unknown; errors?: unknown };
  const message = Array.isArray(b.message)
    ? b.message.join(', ')
    : typeof b.message === 'string'
      ? b.message
      : `Request failed (${status})`;
  const errors =
    b.errors && typeof b.errors === 'object' ? (b.errors as Record<string, string[]>) : undefined;
  return {
    ok: false,
    status,
    message,
    ...(typeof b.code === 'string' ? { code: b.code } : {}),
    ...(errors ? { errors } : {}),
  };
}
