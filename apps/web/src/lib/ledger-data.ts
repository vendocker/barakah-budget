import {
  AuthUserSchema,
  type LedgerSummary,
  LedgerSummarySchema,
  SESSION_COOKIE_NAME,
} from '@barakah/shared';
import { cookies } from 'next/headers';
import { cache } from 'react';
import { loadWebEnv } from '../config/env';
import { apiRequest } from './api-client';
import { ONBOARDED_COOKIE } from './household';
import { HOUSEHOLD_COOKIE } from './ledgers';
import { serverGet } from './server-api';

// cache(): the layouts and the page share one fetch per request.
export const getMe = cache(() => serverGet('/auth/me', AuthUserSchema));
export const getLedgers = cache(() => serverGet('/ledgers', LedgerSummarySchema.array()));

/** The household id chosen on this device. May be stale: pass it through `pickHousehold`. */
export async function getSelectedHousehold(): Promise<string | null> {
  return (await cookies()).get(HOUSEHOLD_COOKIE)?.value ?? null;
}

/** Whether this device is past onboarding. */
export async function getOnboarded(): Promise<boolean> {
  return (await cookies()).has(ONBOARDED_COOKIE);
}

/**
 * For the public landing page: the visitor's ledgers, or null when signed out. Throws when the API
 * fails, so that signed-in people see an error with a retry instead of a page asking them to sign in.
 */
export async function getSignedInLedgers(): Promise<LedgerSummary[] | null> {
  const token = (await cookies()).get(SESSION_COOKIE_NAME)?.value;
  if (!token) return null;
  const res = await apiRequest(
    loadWebEnv().API_INTERNAL_URL,
    '/ledgers',
    LedgerSummarySchema.array(),
    { cookie: `${SESSION_COOKIE_NAME}=${encodeURIComponent(token)}` },
  );
  if (res.ok) return res.data;
  if (res.status === 401) return null;
  throw new Error(`API /ledgers failed (${res.status}): ${res.message}`);
}
