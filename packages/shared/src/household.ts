import { z } from 'zod';
import { HouseholdRoleSchema } from './ledger.js';
import { TextSchema } from './text.js';

/** Longest household name, in the form too. */
export const HOUSEHOLD_NAME_MAX = 100;

/** Body of POST /households. A blank name answers `name_required`. */
export const CreateHouseholdRequestSchema = z.object({
  name: TextSchema.trim().max(HOUSEHOLD_NAME_MAX),
});
export type CreateHouseholdRequest = z.infer<typeof CreateHouseholdRequestSchema>;

export const CreatedHouseholdSchema = z.object({ householdId: z.uuid(), ledgerId: z.uuid() });
export type CreatedHousehold = z.infer<typeof CreatedHouseholdSchema>;

/** Body of POST /households/:id/invites. */
export const CreateInviteRequestSchema = z.object({ role: HouseholdRoleSchema });
export type CreateInviteRequest = z.infer<typeof CreateInviteRequestSchema>;

/** An invite works once, until `expiresAt`. */
export const CreatedInviteSchema = z.object({
  id: z.uuid(),
  token: z.string(),
  expiresAt: z.iso.datetime(),
});
export type CreatedInvite = z.infer<typeof CreatedInviteSchema>;

/** An invite nobody has used yet, as its household's owner sees it: without the link. */
export const PendingInviteSchema = z.object({
  id: z.uuid(),
  role: HouseholdRoleSchema,
  expiresAt: z.iso.datetime(),
});
export type PendingInvite = z.infer<typeof PendingInviteSchema>;

export const AcceptedInviteSchema = z.object({ householdId: z.uuid() });
export type AcceptedInvite = z.infer<typeof AcceptedInviteSchema>;

/**
 * Body of POST /households/:id/leave. The last member's leaving deletes the household and its
 * budget, so without `deleteIfLast` it answers `last_member` and changes nothing.
 */
export const LeaveHouseholdRequestSchema = z
  .object({ deleteIfLast: z.boolean().default(false) })
  .prefault({});
export type LeaveHouseholdRequest = z.infer<typeof LeaveHouseholdRequestSchema>;

export const MemberSchema = z.object({
  userId: z.uuid(),
  displayName: z.string(),
  role: HouseholdRoleSchema,
  joinedAt: z.iso.datetime(),
});
export type Member = z.infer<typeof MemberSchema>;

/** Who wrote an entry of the household. `isMember` is false for someone who has left. */
export const AuthorNameSchema = z.object({
  userId: z.uuid(),
  displayName: z.string(),
  isMember: z.boolean(),
});
export type AuthorName = z.infer<typeof AuthorNameSchema>;
