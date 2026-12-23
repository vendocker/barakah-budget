import { type HealthResponse, HealthResponseSchema } from '@barakah/shared';

/** Fetch API health. Returns null when the API is unreachable or answers with an unexpected shape. */
export async function fetchHealth(baseUrl: string): Promise<HealthResponse | null> {
  try {
    const res = await fetch(`${baseUrl.replace(/\/+$/, '')}/health`, { cache: 'no-store' });
    const parsed = HealthResponseSchema.safeParse(await res.json());
    return parsed.success ? parsed.data : null;
  } catch {
    return null;
  }
}
