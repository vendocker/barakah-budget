import { describe, expect, it } from 'vitest';
import { strategyFor } from './sw-strategy';

const APP_ORIGIN = 'https://barakah.example';

function request(
  path: string,
  options: Partial<{ method: string; mode: string; destination: string }> = {},
) {
  return {
    url: new URL(path, APP_ORIGIN).href,
    method: options.method ?? 'GET',
    mode: options.mode ?? 'cors',
    destination: options.destination ?? '',
  };
}

describe('strategyFor', () => {
  it('keeps non-GET requests network-only, including a ledger form submission', () => {
    expect(
      strategyFor(
        request('/ledger/personal/plan', { method: 'POST', mode: 'navigate' }),
        APP_ORIGIN,
      ),
    ).toBe('network-only');
  });

  it('keeps requests to other origins network-only', () => {
    expect(
      strategyFor({ ...request('/ledgers'), url: 'https://api.example.com/ledgers' }, APP_ORIGIN),
    ).toBe('network-only');
  });

  it('keeps same-origin API requests network-only, including navigations', () => {
    for (const path of ['/api', '/api/', '/api/ledgers']) {
      expect(strategyFor(request(path, { mode: 'navigate' }), APP_ORIGIN), path).toBe(
        'network-only',
      );
    }
    expect(strategyFor(request('/apiary', { mode: 'navigate' }), APP_ORIGIN)).toBe(
      'network-first-page',
    );
  });

  it.each(['/auth', '/auth/', '/auth/callback', '/auth/callback?token=secret', '/authors'])(
    'keeps auth route %s network-only',
    (path) => {
      const expected = path === '/authors' ? 'network-first-page' : 'network-only';
      expect(
        strategyFor(request(path, { mode: 'navigate', destination: 'document' }), APP_ORIGIN),
      ).toBe(expected);
    },
  );

  it.each(['/invite', '/invite/', '/invite/secret-token', '/invites', '/invitation'])(
    'keeps only invite routes network-only: %s',
    (path) => {
      const expected =
        path === '/invites' || path === '/invitation' ? 'network-first-page' : 'network-only';
      expect(strategyFor(request(path, { mode: 'navigate' }), APP_ORIGIN)).toBe(expected);
    },
  );

  it.each(['/signin', '/signin/', '/signin?next=/invite/secret-token', '/signin-help'])(
    'applies sign-in route boundaries to %s',
    (path) => {
      const expected = path === '/signin-help' ? 'network-first-page' : 'network-only';
      expect(strategyFor(request(path, { mode: 'navigate' }), APP_ORIGIN)).toBe(expected);
    },
  );

  it.each(['/login', '/login/', '/login?next=/invite/secret-token', '/logins'])(
    'keeps the legacy login alias excluded with route boundaries: %s',
    (path) => {
      const expected = path === '/logins' ? 'network-first-page' : 'network-only';
      expect(strategyFor(request(path, { mode: 'navigate' }), APP_ORIGIN)).toBe(expected);
    },
  );

  it('keeps sign-in URLs carrying secrets network-only', () => {
    expect(
      strategyFor(
        request('/signin?next=%2Finvite%2Fsecret-token', { mode: 'navigate' }),
        APP_ORIGIN,
      ),
    ).toBe('network-only');
    expect(
      strategyFor(request('/auth/callback?token=secret', { mode: 'navigate' }), APP_ORIGIN),
    ).toBe('network-only');
    expect(strategyFor(request('/invite/secret-token', { mode: 'navigate' }), APP_ORIGIN)).toBe(
      'network-only',
    );
  });

  it('keeps any request with an _rsc query parameter network-only', () => {
    for (const path of ['/ledger/personal/plan?_rsc=abc', '/icons/logo.png?_rsc=abc']) {
      expect(
        strategyFor(
          request(path, { mode: path.startsWith('/ledger') ? 'navigate' : 'cors' }),
          APP_ORIGIN,
        ),
      ).toBe('network-only');
    }
  });

  it('defaults unclassified requests to network-only', () => {
    expect(strategyFor(request('/ledger/personal/plan'), APP_ORIGIN)).toBe('network-only');
    expect(strategyFor(request('/document.pdf', { destination: 'document' }), APP_ORIGIN)).toBe(
      'network-only',
    );
  });

  it('uses network-first for eligible same-origin navigations', () => {
    expect(strategyFor(request('/ledger/personal/plan', { mode: 'navigate' }), APP_ORIGIN)).toBe(
      'network-first-page',
    );
  });

  it('uses cache-first for Next static assets', () => {
    expect(
      strategyFor(request('/_next/static/chunks/app.js', { destination: 'script' }), APP_ORIGIN),
    ).toBe('cache-first-immutable');
  });

  it('uses stale-while-revalidate for same-origin icons, fonts, and images', () => {
    expect(strategyFor(request('/icons/icon-192.png'), APP_ORIGIN)).toBe('stale-while-revalidate');
    expect(strategyFor(request('/assets/app.woff2', { destination: 'font' }), APP_ORIGIN)).toBe(
      'stale-while-revalidate',
    );
    expect(strategyFor(request('/uploads/photo.webp', { destination: 'image' }), APP_ORIGIN)).toBe(
      'stale-while-revalidate',
    );
  });

  it('checks exclusions before otherwise cacheable request modes and destinations', () => {
    for (const path of ['/api/ledgers', '/auth/callback', '/invite/token', '/signin', '/login']) {
      expect(
        strategyFor(request(path, { mode: 'navigate', destination: 'image' }), APP_ORIGIN),
        path,
      ).toBe('network-only');
    }
  });
});

it('never caches the PWA session verification endpoint', () => {
  for (const mode of ['navigate', 'cors']) {
    expect(strategyFor(request('/pwa/session', { mode }), APP_ORIGIN)).toBe('network-only');
  }
});
