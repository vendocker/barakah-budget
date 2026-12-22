import { SetMetadata } from '@nestjs/common';

export const IS_PUBLIC = 'barakah:isPublic';

/** Marks a route or controller as reachable without signing in. Everything else needs a session. */
export const Public = () => SetMetadata(IS_PUBLIC, true);
