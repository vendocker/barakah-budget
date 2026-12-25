import type { Dictionary } from '@barakah/ui/i18n/dictionaries';

/** Set once onboarding is settled on this device: without a household, `/` opens the personal ledger. */
export const ONBOARDED_COOKIE = 'barakah_onboarded';
/** How long this device remembers its household choices. */
export const CHOICE_MAX_AGE_SECONDS = 60 * 60 * 24 * 365;

/** `document.cookie` value that marks onboarding as settled. */
export function onboardedCookieString({ secure }: { secure: boolean }): string {
  return `${ONBOARDED_COOKIE}=1; path=/; max-age=${CHOICE_MAX_AGE_SECONDS}; samesite=lax${secure ? '; secure' : ''}`;
}

export type HouseholdErrorKey = Extract<
  keyof Dictionary['errors'],
  | 'generic'
  | 'alreadyPartner'
  | 'nameRequired'
  | 'invalidInvite'
  | 'lastPartner'
  | 'lastMember'
  | 'notOwner'
>;

const KEYS = new Map<string, HouseholdErrorKey>([
  ['already_partner', 'alreadyPartner'],
  ['already_member', 'alreadyPartner'],
  ['name_required', 'nameRequired'],
  ['invalid_invite', 'invalidInvite'],
  ['last_partner', 'lastPartner'],
  ['last_member', 'lastMember'],
  ['not_owner', 'notOwner'],
]);

/** The sentence in `t.errors` for a refusal, by the API's `code`, never by message text. */
export function householdErrorKey(code: string | undefined): HouseholdErrorKey {
  return KEYS.get(code ?? '') ?? 'generic';
}

/** Accepts a pasted invite link or a bare token and returns the token. */
export function extractInviteToken(input: string): string {
  const trimmed = input.trim();
  return /\/invite\/([^/?#\s]+)/.exec(trimmed)?.[1] ?? trimmed;
}
