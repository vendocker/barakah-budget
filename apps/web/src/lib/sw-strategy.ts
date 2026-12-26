export type ServiceWorkerStrategy =
  'network-only' | 'network-first-page' | 'stale-while-revalidate' | 'cache-first-immutable';

export type StrategyRequest = {
  url: string;
  method: string;
  mode: string;
  destination: string;
};

function isRoute(pathname: string, route: string): boolean {
  return pathname === route || pathname.startsWith(`${route}/`);
}

export function strategyFor(req: StrategyRequest, appOrigin: string): ServiceWorkerStrategy {
  if (req.method !== 'GET') return 'network-only';

  let url: URL;
  try {
    url = new URL(req.url);
  } catch {
    return 'network-only';
  }

  if (url.origin !== new URL(appOrigin).origin) return 'network-only';

  const { pathname, searchParams } = url;
  if (
    isRoute(pathname, '/api') ||
    isRoute(pathname, '/pwa/session') ||
    isRoute(pathname, '/auth') ||
    isRoute(pathname, '/invite') ||
    isRoute(pathname, '/signin') ||
    isRoute(pathname, '/login') ||
    searchParams.has('_rsc')
  ) {
    return 'network-only';
  }

  if (req.mode === 'navigate') return 'network-first-page';
  if (pathname.startsWith('/_next/static/')) return 'cache-first-immutable';
  if (isRoute(pathname, '/icons') || req.destination === 'font' || req.destination === 'image') {
    return 'stale-while-revalidate';
  }

  return 'network-only';
}
