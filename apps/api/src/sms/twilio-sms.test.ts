import { afterEach, expect, test, vi } from 'vitest';
import { TwilioSms } from './twilio-sms.js';

const account = { sid: 'AC1', authToken: 'secret', from: '+15550001111' };

afterEach(() => vi.unstubAllGlobals());

test('posts the message to the Twilio account', async () => {
  const fetch = vi.fn().mockResolvedValue(new Response('{}', { status: 201 }));
  vi.stubGlobal('fetch', fetch);
  await new TwilioSms(account).send('+8801712345678', 'কোড: 123456');
  const [url, init] = fetch.mock.calls[0] as [string, RequestInit];
  expect(url).toBe('https://api.twilio.com/2010-04-01/Accounts/AC1/Messages.json');
  expect(init.method).toBe('POST');
  expect(new Headers(init.headers).get('authorization')).toBe(`Basic ${btoa('AC1:secret')}`);
  expect(Object.fromEntries(init.body as URLSearchParams)).toEqual({
    To: '+8801712345678',
    From: '+15550001111',
    Body: 'কোড: 123456',
  });
});

test('fails when Twilio refuses, without putting the message in the error', async () => {
  const body = JSON.stringify({ code: 21211, message: 'Invalid To' });
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response(body, { status: 400 })));
  const sending = new TwilioSms(account).send('+8801712345678', 'কোড: 123456');
  await expect(sending).rejects.toThrow(/Twilio.*400.*21211/);
  await expect(sending).rejects.not.toThrow(/123456/);
});
