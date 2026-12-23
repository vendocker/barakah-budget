import { SmsSender } from './sms-sender.js';

const TIMEOUT_MS = 10_000;

export interface TwilioAccount {
  sid: string;
  authToken: string;
  /** The number or sender the messages come from. */
  from: string;
}

/** Real SMS through Twilio's REST API. */
export class TwilioSms extends SmsSender {
  constructor(private readonly account: TwilioAccount) {
    super();
  }

  async send(to: string, text: string): Promise<void> {
    const { sid, authToken, from } = this.account;
    const res = await fetch(`https://api.twilio.com/2010-04-01/Accounts/${sid}/Messages.json`, {
      method: 'POST',
      headers: { authorization: `Basic ${Buffer.from(`${sid}:${authToken}`).toString('base64')}` },
      body: new URLSearchParams({ To: to, From: from, Body: text }),
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    if (res.ok) return;
    // Twilio's error code is enough to look the problem up; the message holds a sign-in code.
    const { code } = (await res.json().catch(() => ({}))) as { code?: number };
    throw new Error(`Twilio refused the SMS (HTTP ${res.status}, code ${code ?? 'unknown'})`);
  }
}
