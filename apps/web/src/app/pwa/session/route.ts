import { AuthUserSchema, SESSION_COOKIE_NAME } from '@barakah/shared';
import { cookies } from 'next/headers';
import { loadWebEnv } from '../../../config/env';
import { apiRequest } from '../../../lib/api-client';

export const dynamic = 'force-dynamic';

function sessionResponse(status: number): Response {
  return new Response(null, {
    status,
    headers: {
      'Cache-Control': 'no-store',
    },
  });
}

export async function GET(): Promise<Response> {
  try {
    const token = (await cookies()).get(SESSION_COOKIE_NAME)?.value;

    if (!token) return sessionResponse(401);

    const result = await apiRequest(loadWebEnv().API_INTERNAL_URL, '/auth/me', AuthUserSchema, {
      cookie: `${SESSION_COOKIE_NAME}=${encodeURIComponent(token)}`,
    });

    if (result.ok) return sessionResponse(204);
    if (result.status === 401) return sessionResponse(401);

    return sessionResponse(503);
  } catch {
    return sessionResponse(503);
  }
}
