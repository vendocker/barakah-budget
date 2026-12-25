// @vitest-environment jsdom
import type { LedgerSummary, Member } from '@barakah/shared';
import { I18nProvider } from '@barakah/ui/i18n/client';
import { cleanup, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import {
  cancelInvite,
  createHousehold,
  createInvite,
  leaveHousehold,
  removeMember,
} from '../../lib/household-actions';
import { mockDialogs } from '../../test/dialogs';
import { HouseholdSettings } from './household-settings';

const router = vi.hoisted(() => ({ push: vi.fn(), replace: vi.fn(), refresh: vi.fn() }));
vi.mock('next/navigation', () => ({ useRouter: () => router }));
vi.mock('../../lib/household-actions', () => ({
  cancelInvite: vi.fn(),
  createHousehold: vi.fn(),
  createInvite: vi.fn(),
  leaveHousehold: vi.fn(),
  removeMember: vi.fn(),
}));

beforeAll(mockDialogs);
afterEach(() => {
  cleanup();
  vi.resetAllMocks();
  Reflect.deleteProperty(navigator, 'share');
});

const member = (userId: string, displayName: string, role: Member['role']): Member => ({
  userId,
  displayName,
  role,
  joinedAt: '2026-12-01T00:00:00.000Z',
});
const members = [
  member('nadia', 'নাদিয়া', 'partner'),
  member('arif', 'আরিফ', 'partner'),
  member('salma', 'সালমা', 'viewer'),
];
const household = (role: Member['role'] = 'partner'): NonNullable<LedgerSummary['household']> => ({
  id: 'h',
  name: 'আমাদের সংসার',
  ownerId: 'nadia',
  role,
});

function setup(props: Partial<Parameters<typeof HouseholdSettings>[0]> = {}) {
  const page = (changed: typeof props = {}) => (
    <I18nProvider locale="bn">
      <HouseholdSettings
        me="nadia"
        household={household()}
        members={members}
        invites={[]}
        timezone="Asia/Dhaka"
        runsHousehold
        {...props}
        {...changed}
      />
    </I18nProvider>
  );
  const { rerender } = render(page());
  /** What `router.refresh()` does when the server's answer arrives. */
  return { reload: (changed: typeof props) => rerender(page(changed)) };
}
const button = (name: string) => screen.getByRole('button', { name });

describe('members', () => {
  it('shows who is who, and lets the owner remove everyone else', () => {
    setup();
    const rows = screen.getAllByRole('listitem').map((r) => r.textContent);
    expect(rows[0]).toContain('সঙ্গী · মালিক · আপনি');
    expect(rows[1]).toContain('সঙ্গী');
    expect(rows[1]).not.toContain('মালিক');
    expect(rows[2]).toContain('দর্শক');
    expect(screen.queryByRole('button', { name: 'নাদিয়া-কে সরিয়ে দিন' })).toBeNull();
    expect(button('আরিফ-কে সরিয়ে দিন')).toBeTruthy();
  });

  it('asks before removing, then reloads the list', async () => {
    vi.mocked(removeMember).mockResolvedValue({ ok: true });
    setup();
    await userEvent.click(button('সালমা-কে সরিয়ে দিন'));
    const dialog = screen.getByRole('alertdialog', { name: 'সালমা-কে সরিয়ে দেবেন?' });
    expect(removeMember).not.toHaveBeenCalled();
    await userEvent.click(within(dialog).getByRole('button', { name: 'হ্যাঁ, সরিয়ে দিন' }));
    expect(removeMember).toHaveBeenCalledWith('h', 'salma');
    await vi.waitFor(() => expect(router.refresh).toHaveBeenCalled());
    await vi.waitFor(() => expect(screen.queryByRole('alertdialog')).toBeNull());
  });

  it('says when removing failed', async () => {
    vi.mocked(removeMember).mockResolvedValue({ ok: false, code: 'not_owner' });
    setup();
    await userEvent.click(button('সালমা-কে সরিয়ে দিন'));
    await userEvent.click(button('হ্যাঁ, সরিয়ে দিন'));
    expect((await screen.findByRole('alert')).textContent).toBe('এটা শুধু সংসারের মালিক করতে পারেন।');
  });

  it('reloads the list when someone else already changed it', async () => {
    vi.mocked(removeMember).mockResolvedValue({ ok: false, code: 'not_member' });
    setup();
    await userEvent.click(button('সালমা-কে সরিয়ে দিন'));
    await userEvent.click(button('হ্যাঁ, সরিয়ে দিন'));
    expect(await screen.findByRole('alert')).toBeTruthy();
    expect(router.refresh).toHaveBeenCalled();
  });

  it.each([
    ['was removed', { ok: true }],
    ['had already left', { ok: false, code: 'not_member' }],
  ] as const)('moves focus to the heading when the row of someone who %s goes', async (_, res) => {
    vi.mocked(removeMember).mockResolvedValue(res);
    const { reload } = setup();
    await userEvent.click(button('সালমা-কে সরিয়ে দিন'));
    await userEvent.click(button('হ্যাঁ, সরিয়ে দিন'));
    await vi.waitFor(() => expect(screen.queryByRole('alertdialog')).toBeNull());
    reload({ members: members.slice(0, 2) });
    expect(document.activeElement).toBe(screen.getByRole('heading', { name: 'আমাদের সংসার' }));
  });

  it('leaves focus alone when the list reloads for another reason', async () => {
    const { reload } = setup();
    await userEvent.click(button('সালমা-কে সরিয়ে দিন'));
    await userEvent.click(button('বাদ দিন'));
    expect(document.activeElement).toBe(button('সালমা-কে সরিয়ে দিন'));
    reload({ members: members.slice(0, 2) });
    expect(document.activeElement).toBe(document.body);
  });

  it('gives nobody but the owner the invite and remove buttons', () => {
    setup({ me: 'arif' });
    expect(screen.queryByRole('button', { name: /সরিয়ে দিন/ })).toBeNull();
    expect(screen.queryByRole('heading', { name: 'কাউকে আমন্ত্রণ জানান' })).toBeNull();
    expect(button('সংসার ছেড়ে যান')).toBeTruthy();
  });
});

describe('inviting', () => {
  it('makes a link for the chosen role and copies it', async () => {
    const user = userEvent.setup();
    vi.mocked(createInvite).mockResolvedValue({ ok: true, id: 'new', token: 'tok' });
    setup();
    expect(screen.queryByLabelText('আমন্ত্রণ লিংক')).toBeNull();
    await user.click(button('দর্শক হিসেবে আমন্ত্রণ'));
    expect(createInvite).toHaveBeenCalledWith('h', 'viewer');
    const link = `${window.location.origin}/invite/tok`;
    expect((await screen.findByLabelText<HTMLInputElement>('আমন্ত্রণ লিংক')).value).toBe(link);
    expect(button('দর্শক হিসেবে আমন্ত্রণ').getAttribute('aria-pressed')).toBe('true');
    expect(button('সঙ্গী হিসেবে আমন্ত্রণ').getAttribute('aria-pressed')).toBe('false');
    expect(screen.queryByRole('button', { name: 'শেয়ার করুন' })).toBeNull();
    await user.click(button('কপি করুন'));
    expect(await navigator.clipboard.readText()).toBe(link);
    expect(await screen.findByRole('button', { name: 'কপি হয়েছে' })).toBeTruthy();
  });

  it('takes the link away after removing someone, which cancels it', async () => {
    vi.mocked(createInvite).mockResolvedValue({ ok: true, id: 'new', token: 'tok' });
    vi.mocked(removeMember).mockResolvedValue({ ok: true });
    setup();
    await userEvent.click(button('দর্শক হিসেবে আমন্ত্রণ'));
    await screen.findByLabelText('আমন্ত্রণ লিংক');
    await userEvent.click(button('সালমা-কে সরিয়ে দিন'));
    expect(screen.getByRole('alertdialog').textContent).toContain('আমন্ত্রণ লিংকগুলোও বাতিল হবে');
    await userEvent.click(button('হ্যাঁ, সরিয়ে দিন'));
    await vi.waitFor(() => expect(screen.queryByLabelText('আমন্ত্রণ লিংক')).toBeNull());
  });

  it('takes the link away when removing failed too: it may be cancelled all the same', async () => {
    vi.mocked(createInvite).mockResolvedValue({ ok: true, id: 'new', token: 'tok' });
    vi.mocked(removeMember).mockResolvedValue({ ok: false, code: 'not_member' });
    setup();
    await userEvent.click(button('দর্শক হিসেবে আমন্ত্রণ'));
    await screen.findByLabelText('আমন্ত্রণ লিংক');
    await userEvent.click(button('সালমা-কে সরিয়ে দিন'));
    await userEvent.click(button('হ্যাঁ, সরিয়ে দিন'));
    await screen.findByRole('alert');
    expect(screen.queryByLabelText('আমন্ত্রণ লিংক')).toBeNull();
  });

  it('shares the link where the device can', async () => {
    const share = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, 'share', { value: share, configurable: true });
    vi.mocked(createInvite).mockResolvedValue({ ok: true, id: 'new', token: 'tok' });
    setup();
    await userEvent.click(button('সঙ্গী হিসেবে আমন্ত্রণ'));
    await userEvent.click(await screen.findByRole('button', { name: 'শেয়ার করুন' }));
    expect(share).toHaveBeenCalledWith({
      text: 'বারাকাহ বাজেটে আমাদের সংসারে যোগ দিন:',
      url: `${window.location.origin}/invite/tok`,
    });
  });
});

describe('unused invites', () => {
  const invites = [
    { id: 'i1', role: 'partner', expiresAt: '2026-12-31T06:00:00.000Z' },
    { id: 'i2', role: 'viewer', expiresAt: '2027-01-01T06:00:00.000Z' },
  ] as const;
  const cancel = (n: number) =>
    screen.getAllByRole('button', { name: /^আমন্ত্রণ বাতিল করুন/ })[n] as HTMLElement;

  it('are listed for the owner, with how long they work', () => {
    setup({ invites: [...invites] });
    const list = screen.getByRole('list', { name: 'অব্যবহৃত আমন্ত্রণ' });
    const rows = within(list)
      .getAllByRole('listitem')
      .map((r) => r.textContent);
    expect(rows).toEqual([
      expect.stringMatching(/^সঙ্গী.*৩১ ডিসেম্বর/),
      expect.stringMatching(/^দর্শক.*১ জানুয়ার/),
    ]);
    cleanup();
    setup({ invites: [] });
    expect(screen.queryByRole('list', { name: 'অব্যবহৃত আমন্ত্রণ' })).toBeNull();
  });

  it('can be cancelled, and the focus stays on the panel when the row goes', async () => {
    vi.mocked(cancelInvite).mockResolvedValue({ ok: true });
    const { reload } = setup({ invites: [...invites] });
    await userEvent.click(cancel(1));
    expect(cancelInvite).toHaveBeenCalledWith('h', 'i2');
    await vi.waitFor(() => expect(router.refresh).toHaveBeenCalled());
    reload({ invites: [invites[0]] });
    expect(document.activeElement).toBe(
      screen.getByRole('heading', { name: 'কাউকে আমন্ত্রণ জানান' }),
    );
  });

  it('show a new one, and take its link away when it is cancelled', async () => {
    vi.mocked(createInvite).mockResolvedValue({ ok: true, id: 'i1', token: 'tok' });
    vi.mocked(cancelInvite).mockResolvedValue({ ok: true });
    const { reload } = setup();
    await userEvent.click(button('সঙ্গী হিসেবে আমন্ত্রণ'));
    await vi.waitFor(() => expect(router.refresh).toHaveBeenCalled());
    reload({ invites: [invites[0]] });
    expect(screen.getByLabelText('আমন্ত্রণ লিংক')).toBeTruthy();
    await userEvent.click(cancel(0));
    await vi.waitFor(() => expect(screen.queryByLabelText('আমন্ত্রণ লিংক')).toBeNull());
  });

  it('say so when cancelling failed', async () => {
    vi.mocked(cancelInvite).mockResolvedValue({ ok: false });
    setup({ invites: [...invites] });
    await userEvent.click(cancel(0));
    expect(await screen.findByRole('alert')).toBeTruthy();
  });
});

describe('leaving', () => {
  it('asks first, then goes home', async () => {
    vi.mocked(leaveHousehold).mockResolvedValue({ ok: true });
    setup();
    await userEvent.click(button('সংসার ছেড়ে যান'));
    expect(leaveHousehold).not.toHaveBeenCalled();
    await userEvent.click(button('হ্যাঁ, ছেড়ে যাব'));
    expect(leaveHousehold).toHaveBeenCalledWith('h', { deleteIfLast: false });
    await vi.waitFor(() => expect(router.replace).toHaveBeenCalledWith('/'));
  });

  it('warns the last member that the budget is deleted for good', async () => {
    setup({ members: members.slice(0, 1) });
    await userEvent.click(button('সংসার ছেড়ে যান'));
    const dialog = screen.getByRole('alertdialog', { name: 'সংসার ছেড়ে যাবেন?' });
    expect(dialog.textContent).toContain('চিরতরে মুছে যাবে');
    vi.mocked(leaveHousehold).mockResolvedValue({ ok: true });
    await userEvent.click(within(dialog).getByRole('button', { name: 'হ্যাঁ, মুছে ছেড়ে যাব' }));
    expect(leaveHousehold).toHaveBeenCalledWith('h', { deleteIfLast: true });
  });

  it('tells the owner, and only the owner, that unused invites stop working', async () => {
    setup();
    await userEvent.click(button('সংসার ছেড়ে যান'));
    expect(screen.getByRole('alertdialog').textContent).toContain('আমন্ত্রণ লিংক');
    cleanup();
    setup({ me: 'arif' });
    await userEvent.click(button('সংসার ছেড়ে যান'));
    expect(screen.getByRole('alertdialog').textContent).not.toContain('আমন্ত্রণ');
  });

  it.each([
    ['সংসার ছেড়ে যান', 'হ্যাঁ, ছেড়ে যাব', leaveHousehold],
    ['সালমা-কে সরিয়ে দিন', 'হ্যাঁ, সরিয়ে দিন', removeMember],
  ] as const)('cannot be called off once it is under way: %s', async (open, yes, action) => {
    let answer: (result: { ok: true }) => void = () => {};
    vi.mocked(action).mockReturnValue(new Promise((resolve) => (answer = resolve)));
    setup();
    await userEvent.click(button(open));
    await userEvent.click(button(yes));
    expect(button('বাদ দিন').getAttribute('aria-disabled')).toBe('true');
    await userEvent.click(button('বাদ দিন'));
    expect(screen.getByRole('alertdialog')).toBeTruthy();
    answer({ ok: true });
    await vi.waitFor(() => expect(screen.queryByRole('alertdialog')).toBeNull());
  });

  it('can be called off while it checks who is still there', async () => {
    let checked = () => {};
    vi.mocked(router.refresh).mockReturnValue(new Promise<void>((resolve) => (checked = resolve)));
    setup();
    await userEvent.click(button('সংসার ছেড়ে যান'));
    expect(button('হ্যাঁ, ছেড়ে যাব').hasAttribute('disabled')).toBe(true);
    expect(button('বাদ দিন').hasAttribute('aria-disabled')).toBe(false);
    await userEvent.click(button('বাদ দিন'));
    checked();
    await vi.waitFor(() => expect(screen.queryByRole('alertdialog')).toBeNull());
  });

  it('does not speak of deleting while others stay', async () => {
    setup({ members: members.slice(0, 2) });
    await userEvent.click(button('সংসার ছেড়ে যান'));
    expect(screen.getByRole('alertdialog').textContent).not.toContain('মুছে');
    expect(button('হ্যাঁ, ছেড়ে যাব')).toBeTruthy();
  });

  it('checks who is still there when asking, and warns once the others have left', async () => {
    const { reload } = setup();
    await userEvent.click(button('সংসার ছেড়ে যান'));
    expect(router.refresh).toHaveBeenCalled();
    reload({ members: members.slice(0, 1) });
    expect(screen.getByRole('alertdialog').textContent).toContain('চিরতরে মুছে যাবে');
  });

  it('deletes nothing when the others left at the last moment, and says so', async () => {
    vi.mocked(leaveHousehold).mockResolvedValue({ ok: false, code: 'last_member' });
    setup();
    await userEvent.click(button('সংসার ছেড়ে যান'));
    vi.mocked(router.refresh).mockClear();
    await userEvent.click(button('হ্যাঁ, ছেড়ে যাব'));
    expect((await screen.findByRole('alert')).textContent).toContain('এখন শুধু আপনিই আছেন');
    expect(router.refresh).toHaveBeenCalled();
    expect(router.replace).not.toHaveBeenCalled();
  });

  it('tells the last partner what to do about the viewers', async () => {
    vi.mocked(leaveHousehold).mockResolvedValue({ ok: false, code: 'last_partner' });
    setup();
    await userEvent.click(button('সংসার ছেড়ে যান'));
    await userEvent.click(button('হ্যাঁ, ছেড়ে যাব'));
    expect((await screen.findByRole('alert')).textContent).toContain('আপনিই শেষ সঙ্গী');
    expect(router.replace).not.toHaveBeenCalled();
  });
});

describe('a household of their own', () => {
  it('lets a viewer-only member start one', async () => {
    vi.mocked(createHousehold).mockResolvedValue({ ok: true });
    setup({ me: 'salma', household: household('viewer'), runsHousehold: false });
    expect(screen.getByRole('heading', { name: 'নিজের সংসার শুরু করুন' })).toBeTruthy();
    await userEvent.type(screen.getByLabelText('সংসারের নাম'), 'আমার সংসার');
    await userEvent.click(button('সংসার তৈরি করুন'));
    expect(createHousehold).toHaveBeenCalledWith('আমার সংসার');
    await vi.waitFor(() => expect(router.replace).toHaveBeenCalledWith('/ledger/household'));
  });

  it('is not offered to a partner', () => {
    setup();
    expect(screen.queryByRole('heading', { name: 'নিজের সংসার শুরু করুন' })).toBeNull();
  });

  it('works with no household at all: start one or join one', () => {
    setup({ household: null, members: [], runsHousehold: false });
    expect(screen.getByText(/এখন আপনি কোনো সংসারে নেই/)).toBeTruthy();
    expect(screen.getByRole('heading', { name: 'নিজের সংসার শুরু করুন' })).toBeTruthy();
    expect(screen.getByLabelText('আমন্ত্রণ লিংক')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'সংসার ছেড়ে যান' })).toBeNull();
  });
});
