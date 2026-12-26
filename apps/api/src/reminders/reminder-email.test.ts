import { expect, test } from 'vitest';
import { reminderEmail } from './reminder-email.js';

const settings = 'https://b.example/settings/reminders';

test.each([
  ['bn', 'বারাকাহ বাজেট', 'আজ এখনো কিছু যোগ করা হয়নি।', 'বন্ধ করতে'],
  ['en', 'Barakah Budget', 'Nothing has been added today.', 'turn these reminders off'],
])('says how to turn it off, as text and HTML (%s)', (locale, title, body, how) => {
  const mail = reminderEmail(locale, { title, body }, 'https://b.example');
  expect(mail.subject).toBe(title);
  for (const part of [mail.text, mail.html]) {
    expect(part).toContain(body);
    expect(part).toContain(how);
    expect(part).toContain(settings);
  }
  expect(mail.html).toContain(`href="${settings}"`);
  expect(mail.html).toContain(`lang="${locale}"`);
  // Mail programs show their own "unsubscribe" with it; without one people mark it as spam.
  expect(mail.headers).toEqual({ 'List-Unsubscribe': `<${settings}>` });
});
