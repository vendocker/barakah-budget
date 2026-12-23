import { afterEach, describe, expect, test, vi } from 'vitest';
import { fetchHealth } from './health';

const ok = { status: 'ok', version: 'v1.0.0', env: 'staging', db: 'up' };

afterEach(() => vi.unstubAllGlobals());

describe('fetchHealth', () => {
  test('returns the parsed body and calls /health', async () => {
    const f = vi.fn().mockResolvedValue(new Response(JSON.stringify(ok), { status: 200 }));
    vi.stubGlobal('fetch', f);
    expect(await fetchHealth('http://api/api/')).toEqual(ok);
    expect(f.mock.calls[0]?.[0]).toBe('http://api/api/health');
  });

  test('returns the body on 503 so the page can show db down', async () => {
    const down = { ...ok, db: 'down' };
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(new Response(JSON.stringify(down), { status: 503 })),
    );
    expect(await fetchHealth('http://x')).toEqual(down);
  });

  test('fetchHealth returns null on bad payload', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response('{"status":"nope"}')));
    expect(await fetchHealth('http://x')).toBeNull();
  });

  test('fetchHealth returns null on network error', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('fetch failed')));
    expect(await fetchHealth('http://x')).toBeNull();
  });
});
