import type { Mail } from '../mail/mailer.service.js';
import type { Message } from './reminder-logic.js';

const TURN_OFF = {
  bn: 'এই স্মরণ বার্তা বন্ধ করতে বা সময় বদলাতে এখানে যান:',
  en: 'To turn these reminders off or change the time, go to:',
};

/** The reminder as a mail. Our own texts and address, so nothing needs escaping. */
export function reminderEmail(
  locale: string,
  { title, body }: Message,
  appUrl: string,
): Omit<Mail, 'to'> {
  const lang = locale === 'en' ? 'en' : 'bn';
  const turnOff = TURN_OFF[lang];
  const settings = `${appUrl}/settings/reminders`;
  return {
    subject: title,
    text: `${body}\n\n${appUrl}\n\n${turnOff}\n${settings}\n`,
    html: `<!doctype html><html lang="${lang}"><body><p>${body}</p><p><a href="${appUrl}">${title}</a></p><p>${turnOff} <a href="${settings}">${settings}</a></p></body></html>`,
    headers: { 'List-Unsubscribe': `<${settings}>` },
  };
}
