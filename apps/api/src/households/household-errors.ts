import { HttpException } from '@nestjs/common';

/** Why a household change was refused: status and message per `code` (dev-taki's SQL error codes). */
const ERRORS = {
  already_partner: [409, 'You are already a partner in a household'],
  already_member: [409, 'You are already a member of this household'],
  not_owner: [403, 'Only the household owner can do this'],
  name_required: [400, 'A household needs a name'],
  last_partner: [400, 'Remove the remaining members before the last partner leaves'],
  last_member: [409, 'Leaving as the last member deletes the household; confirm that first'],
  owner_cannot_remove_self: [400, 'The owner cannot remove themselves; leave instead'],
  invalid_invite: [404, 'The invite is invalid, expired or already used'],
  not_member: [404, 'Not a member of this household'],
} as const;

export type HouseholdErrorCode = keyof typeof ERRORS;

export function householdError(code: HouseholdErrorCode): HttpException {
  const [status, message] = ERRORS[code];
  return new HttpException({ statusCode: status, message, code }, status);
}
