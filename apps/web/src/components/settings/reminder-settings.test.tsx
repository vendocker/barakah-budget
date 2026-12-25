// @vitest-environment jsdom
import type { ReminderSettings as Settings } from '@barakah/shared';
import { I18nProvider } from '@barakah/ui/i18n/client';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { keepPushSubscription, pushBlocker, subscribePush, unsubscribePush } from '../../lib/push';
import { saveReminderSettings } from '../../lib/reminder-actions';
import { ReminderSettings } from './reminder-settings';

vi.mock('next/navigation', () => ({ useRouter: () => ({ refresh: vi.fn() }) }));
vi.mock('../../lib/reminder-actions', () => ({ saveReminderSettings: vi.fn() }));
vi.mock('../../lib/push', () => ({
  keepPushSubscription: vi.fn(),
  pushBlocker: vi.fn(),
  subscribePush: vi.fn(),
  unsubscribePush: vi.fn(),
}));

const saved: Settings = {
  remindersEnabled: true,
  reminderTime: '21:00',
  timezone: 'Asia/Dhaka',
  reminderEmail: true,
  reminderPush: false,
};

beforeEach(() => {
  vi.resetAllMocks();
  vi.mocked(pushBlocker).mockReturnValue(null);
  vi.mocked(keepPushSubscription).mockResolvedValue(false);
  vi.mocked(unsubscribePush).mockResolvedValue(undefined);
  vi.mocked(saveReminderSettings).mockResolvedValue({ ok: true });
});
afterEach(cleanup);

function setup({
  email = 'nadia@example.com',
  vapidPublicKey = 'key',
  ...changed
}: Partial<Settings> & { email?: string | null; vapidPublicKey?: string | null } = {}) {
  render(
    <I18nProvider locale="bn">
      <ReminderSettings
        initial={{ ...saved, ...changed }}
        email={email}
        vapidPublicKey={vapidPublicKey}
      />
    </I18nProvider>,
  );
}
const PUSH = 'ফোন বা ব্রাউজারে বিজ্ঞপ্তি';
const field = (label: string) => screen.getByLabelText<HTMLInputElement>(label);
const isOn = (label: string) => field(label).getAttribute('aria-checked') === 'true';
/** What a screen reader adds to the name. */
const describedBy = (label: string) =>
  document.getElementById(field(label).getAttribute('aria-describedby') ?? '')?.textContent;
const save = () => userEvent.click(screen.getByRole('button', { name: 'সংরক্ষণ করুন' }));
/** Once it is known whether this browser is subscribed. */
const pushReady = () => waitFor(() => expect(field(PUSH).disabled).toBe(false));

// Ports dev-taki's src/features/settings/ReminderSettings.test.tsx.
describe('settings', () => {
  it('shows the saved time and Dhaka time zone', () => {
    setup();
    expect(field('সময়').value).toBe('21:00');
    expect(field('সময় অঞ্চল').value).toBe('Asia/Dhaka');
  });

  it('saves the changed time, in five-minute steps', async () => {
    setup();
    const time = field('সময়');
    expect(time.getAttribute('step')).toBe('300');
    expect(time.getAttribute('max')).toBe('23:50');
    fireEvent.change(time, { target: { value: '20:33' } });
    await save();
    expect(saveReminderSettings).toHaveBeenCalledWith(
      expect.objectContaining({ reminderTime: '20:30' }),
    );
    expect(field('সময়').value).toBe('20:30');
    expect((await screen.findByText('সংরক্ষণ হয়েছে।')).getAttribute('role')).toBe('status');
  });

  // Snapping each keystroke would turn "21:3…" back into "21:00" before the next digit.
  it('snaps a typed time only when they are done with it', () => {
    setup();
    fireEvent.change(field('সময়'), { target: { value: '21:07' } });
    expect(field('সময়').value).toBe('21:07');
    fireEvent.blur(field('সময়'));
    expect(field('সময়').value).toBe('21:05');
  });

  it('saves everything but push, which saves itself', async () => {
    setup();
    await userEvent.click(field('ইমেইলে'));
    fireEvent.change(field('সময় অঞ্চল'), { target: { value: 'Europe/London' } });
    await save();
    expect(saveReminderSettings).toHaveBeenCalledWith({
      remindersEnabled: true,
      reminderTime: '21:00',
      timezone: 'Europe/London',
      reminderEmail: false,
    });
  });

  it('turns the rest off together with the reminders', async () => {
    setup();
    await pushReady();
    await userEvent.click(field('প্রতিদিন স্মরণ করিয়ে দিন'));
    for (const label of ['সময়', 'সময় অঞ্চল', 'ইমেইলে', PUSH]) {
      expect(field(label).disabled).toBe(true);
    }
  });

  it('does not call a change saved that was made while saving', async () => {
    let answer = (_: { ok: boolean }) => {};
    vi.mocked(saveReminderSettings).mockReturnValue(new Promise((resolve) => (answer = resolve)));
    setup();
    await save();
    await userEvent.click(field('ইমেইলে'));
    answer({ ok: true });
    const button = screen.getByRole('button', { name: 'সংরক্ষণ করুন' });
    await waitFor(() => expect(button.getAttribute('aria-disabled')).toBe('false'));
    expect(screen.queryByText('সংরক্ষণ হয়েছে।')).toBeNull();
    expect(isOn('ইমেইলে')).toBe(false);
  });

  it('says when saving failed', async () => {
    vi.mocked(saveReminderSettings).mockResolvedValue({ ok: false });
    setup();
    await save();
    expect((await screen.findByRole('alert')).textContent).toContain('কিছু একটা ঠিক হয়নি');
    expect(screen.queryByText('সংরক্ষণ হয়েছে।')).toBeNull();
  });
});

describe('email', () => {
  it('shows the address it goes to', () => {
    setup();
    expect(describedBy('ইমেইলে')).toBe('nadia@example.com');
  });

  it('is not offered to someone who signed in by phone', () => {
    setup({ email: null });
    expect(screen.queryByLabelText('ইমেইলে')).toBeNull();
    expect(field(PUSH)).toBeTruthy();
  });
});

describe('push', () => {
  it('shows the Home Screen hint and disables push on iOS outside the installed app', async () => {
    vi.mocked(pushBlocker).mockReturnValue('iosInstall');
    setup();
    expect(await screen.findByText(/Home Screen-এ যোগ করুন/)).toBeTruthy();
    expect(field(PUSH).disabled).toBe(true);
    expect(describedBy(PUSH)).toMatch(/Home Screen-এ যোগ করুন/);
  });

  it('turns on only after the subscription succeeds', async () => {
    vi.mocked(subscribePush).mockRejectedValue(new Error('push-denied'));
    setup();
    await pushReady();
    await userEvent.click(field(PUSH));
    expect((await screen.findByRole('alert')).textContent).toContain('অনুমতি দিয়েছেন কিনা');
    expect(isOn(PUSH)).toBe(false);
    expect(saveReminderSettings).not.toHaveBeenCalled();
  });

  it('is on, and saved, once this browser is subscribed', async () => {
    vi.mocked(subscribePush).mockResolvedValue({});
    setup();
    await pushReady();
    await userEvent.click(field(PUSH));
    await waitFor(() => expect(isOn(PUSH)).toBe(true));
    expect(subscribePush).toHaveBeenCalledWith('key');
    expect(saveReminderSettings).toHaveBeenCalledWith({ reminderPush: true });
  });

  // Their other phone keeps its reminders: each browser has a subscription of its own.
  it('turns off in this browser only', async () => {
    vi.mocked(keepPushSubscription).mockResolvedValue(true);
    setup({ reminderPush: true });
    await waitFor(() => expect(isOn(PUSH)).toBe(true));
    await userEvent.click(field(PUSH));
    await waitFor(() => expect(isOn(PUSH)).toBe(false));
    expect(unsubscribePush).toHaveBeenCalled();
    expect(saveReminderSettings).not.toHaveBeenCalled();
  });

  it('stays on when it could not be turned off', async () => {
    vi.mocked(keepPushSubscription).mockResolvedValue(true);
    vi.mocked(unsubscribePush).mockRejectedValue(new Error('blocked'));
    setup({ reminderPush: true });
    await waitFor(() => expect(isOn(PUSH)).toBe(true));
    await userEvent.click(field(PUSH));
    expect(await screen.findByRole('alert')).toBeTruthy();
    expect(isOn(PUSH)).toBe(true);
  });

  it('is not saved again for someone who never turned it on', async () => {
    setup();
    await pushReady();
    expect(keepPushSubscription).not.toHaveBeenCalled();
  });

  // They signed out here, which removed it, or turned push on on another phone.
  it('is off in a browser that is not subscribed', async () => {
    setup({ reminderPush: true });
    await pushReady();
    expect(isOn(PUSH)).toBe(false);
  });

  it('is not offered when the server cannot send it', () => {
    setup({ vapidPublicKey: null });
    expect(screen.queryByLabelText(PUSH)).toBeNull();
  });
});
