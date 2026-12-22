'use client';

import type { z } from 'zod';
import { type ApiRequestOptions, type ApiResult, apiRequest } from './api-client';

/** Browser-side API call (sends the session cookie). Call from event handlers, not during render. */
export function browserApi<S extends z.ZodType | null>(
  path: string,
  schema: S,
  options: Omit<ApiRequestOptions, 'cookie'> = {},
): Promise<ApiResult<S extends z.ZodType ? z.output<S> : null>> {
  const config = window.__BARAKAH_CONFIG__;
  if (!config) throw new Error('Runtime config missing: is <RuntimeConfigScript/> in the layout?');
  return apiRequest(config.apiUrl, path, schema, options);
}
