import { describe, expect, it } from 'vitest';
import { extractInviteToken, householdErrorKey, onboardedCookieString } from './household';

describe('householdErrorKey', () => {
  it.each([
    ['already_partner', 'alreadyPartner'],
    ['already_member', 'alreadyPartner'],
    ['invalid_invite', 'invalidInvite'],
    ['last_partner', 'lastPartner'],
    ['last_member', 'lastMember'],
    ['name_required', 'nameRequired'],
    ['not_owner', 'notOwner'],
    ['owner_cannot_remove_self', 'generic'],
    ['not_member', 'generic'],
    ['constructor', 'generic'],
    [undefined, 'generic'],
  ])('%s -> %s', (code, key) => expect(householdErrorKey(code)).toBe(key));
});

describe('extractInviteToken', () => {
  it('takes the token from a pasted link or a bare token', () => {
    expect(extractInviteToken(' https://app.example/invite/abc-_123?x=1 ')).toBe('abc-_123');
    expect(extractInviteToken('https://app.example/invite/abc-_123/#top')).toBe('abc-_123');
    expect(extractInviteToken('abc-_123')).toBe('abc-_123');
  });
  it('takes it from the whole shared message', () =>
    expect(extractInviteToken('Join us: https://app.example/invite/abc\nSee you')).toBe('abc'));
});

it('the onboarded cookie lasts a year', () => {
  expect(onboardedCookieString({ secure: false })).toBe(
    'barakah_onboarded=1; path=/; max-age=31536000; samesite=lax',
  );
  expect(onboardedCookieString({ secure: true })).toMatch(/; secure$/);
});
