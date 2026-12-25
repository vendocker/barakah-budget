import { afterEach, describe, expect, it, vi } from 'vitest';
import { snapReminderTime, timezoneOptions } from './reminders';

afterEach(() => {
  vi.restoreAllMocks();
});

// Ports the helper cases of dev-taki's src/features/settings/ReminderSettings.test.tsx.
describe('snapReminderTime', () => {
  it('snaps to five-minute steps and never past 23:50', () => {
    expect(snapReminderTime('21:03')).toBe('21:00');
    expect(snapReminderTime('21:07')).toBe('21:05');
    expect(snapReminderTime('21:00')).toBe('21:00');
    expect(snapReminderTime('23:59')).toBe('23:50');
    expect(snapReminderTime('00:02')).toBe('00:00');
  });

  it('goes back to the usual time when there is none', () => {
    expect(snapReminderTime('')).toBe('21:00');
  });
});

describe('timezoneOptions', () => {
  it('always offers Asia/Dhaka and keeps the saved zone', () => {
    const zones = timezoneOptions('Pacific/Odd');
    expect(zones).toContain('Asia/Dhaka');
    expect(zones[0]).toBe('Pacific/Odd');
  });

  it('has a short list for browsers that cannot name the zones', () => {
    vi.spyOn(Intl, 'supportedValuesOf').mockImplementation(() => {
      throw new Error('unsupported');
    });
    expect(timezoneOptions()).toEqual(expect.arrayContaining(['Asia/Dhaka', 'UTC']));
  });
});
