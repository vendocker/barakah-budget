import { safeNext } from '@barakah/shared';

/** Set by proxy.ts on the request: the address (path and query) of the page being opened. */
export const PATH_HEADER = 'x-barakah-path';

/** The sign-in page, returning to `next` afterwards. */
export function signInPath(next: string | null | undefined): string {
  const target = safeNext(next);
  return target === '/' ? '/signin' : `/signin?${new URLSearchParams({ next: target })}`;
}
