'use server';

import {
  AcceptedInviteSchema,
  CreatedHouseholdSchema,
  CreatedInviteSchema,
  type HouseholdRole,
  type LeaveHouseholdRequest,
} from '@barakah/shared';
import { cookies } from 'next/headers';
import type { ApiError } from './api-client';
import { CHOICE_MAX_AGE_SECONDS, ONBOARDED_COOKIE } from './household';
import { selectHousehold } from './select-household';
import { serverRequest } from './server-api';

/** `code` says why the API refused; without one it failed some other way. */
export type HouseholdResult<T = unknown> = ({ ok: true } & T) | { ok: false; code?: string };

const refused = ({ code }: ApiError) => ({ ok: false as const, ...(code ? { code } : {}) });

async function markOnboarded(): Promise<void> {
  (await cookies()).set(ONBOARDED_COOKIE, '1', {
    path: '/',
    maxAge: CHOICE_MAX_AGE_SECONDS,
    sameSite: 'lax',
  });
}

/** The household just started or joined is the one to show. */
async function enter(householdId: string): Promise<{ ok: true }> {
  await selectHousehold(householdId);
  await markOnboarded();
  return { ok: true };
}

export async function createHousehold(name: string): Promise<HouseholdResult> {
  const res = await serverRequest('/households', CreatedHouseholdSchema, {
    method: 'POST',
    body: { name },
  });
  return res.ok ? enter(res.data.householdId) : refused(res);
}

export async function acceptInvite(token: string): Promise<HouseholdResult> {
  const res = await serverRequest(
    `/invites/${encodeURIComponent(token)}/accept`,
    AcceptedInviteSchema,
    { method: 'POST' },
  );
  return res.ok ? enter(res.data.householdId) : refused(res);
}

/** Onboarding without a household: one can be started or joined later from the menu. */
export async function skipHousehold(): Promise<void> {
  await markOnboarded();
}

export async function createInvite(
  householdId: string,
  role: HouseholdRole,
): Promise<HouseholdResult<{ id: string; token: string }>> {
  const res = await serverRequest(
    `/households/${encodeURIComponent(householdId)}/invites`,
    CreatedInviteSchema,
    { method: 'POST', body: { role } },
  );
  return res.ok ? { ok: true, id: res.data.id, token: res.data.token } : refused(res);
}

export async function cancelInvite(householdId: string, id: string): Promise<HouseholdResult> {
  const res = await serverRequest(
    `/households/${encodeURIComponent(householdId)}/invites/${encodeURIComponent(id)}`,
    null,
    { method: 'DELETE' },
  );
  return res.ok ? { ok: true } : refused(res);
}

export async function removeMember(householdId: string, userId: string): Promise<HouseholdResult> {
  const res = await serverRequest(
    `/households/${encodeURIComponent(householdId)}/members/${encodeURIComponent(userId)}`,
    null,
    { method: 'DELETE' },
  );
  return res.ok ? { ok: true } : refused(res);
}

export async function leaveHousehold(
  householdId: string,
  body: LeaveHouseholdRequest,
): Promise<HouseholdResult> {
  const res = await serverRequest(`/households/${encodeURIComponent(householdId)}/leave`, null, {
    method: 'POST',
    body,
  });
  if (!res.ok) return refused(res);
  // Past onboarding: with no household left, `/` opens the personal ledger.
  await markOnboarded();
  return { ok: true };
}
