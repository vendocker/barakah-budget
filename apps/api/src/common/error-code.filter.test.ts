import {
  type ArgumentsHost,
  type HttpServer,
  InternalServerErrorException,
  Logger,
  ServiceUnavailableException,
} from '@nestjs/common';
import { afterEach, expect, test, vi } from 'vitest';
import { ErrorCodeFilter } from './error-code.filter.js';

const log = vi.spyOn(Logger.prototype, 'error').mockImplementation(() => undefined);
afterEach(() => log.mockClear());

/** What the client gets for this error. */
function answerTo(error: unknown): { status: number; body: unknown } {
  const reply = vi.fn();
  const server = { reply, isHeadersSent: () => false } as unknown as HttpServer;
  const host = { getArgByIndex: () => ({}) } as unknown as ArgumentsHost;
  new ErrorCodeFilter(server).catch(error, host);
  const [, body, status] = reply.mock.calls[0] as [unknown, unknown, number];
  return { status, body };
}

const INTERNAL = {
  status: 500,
  body: { statusCode: 500, message: 'Internal server error', code: 'internal' },
};

test('what broke goes to the log whole, with its cause, and not to the client', () => {
  const error = new TypeError('fetch failed', { cause: new Error('ECONNREFUSED') });
  expect(answerTo(error)).toEqual(INTERNAL);
  expect(log).toHaveBeenCalledWith(error);
});

test('the same for one of our own that nobody gave a code', () => {
  const error = new InternalServerErrorException('Amount exceeds the safe integer range');
  expect(answerTo(error)).toEqual(INTERNAL);
  expect(log).toHaveBeenCalledWith(error);
});

test('an answer with a code stays as it is', () => {
  const body = { message: 'No more codes can be sent today', code: 'sms_limit_reached' };
  expect(answerTo(new ServiceUnavailableException(body))).toEqual({ status: 503, body });
  expect(log).not.toHaveBeenCalled();
});

test('a library decides whether its message may be shown', () => {
  const refusal = (expose: boolean) =>
    answerTo(Object.assign(new Error('detail'), { statusCode: 413, expose }));
  expect(refusal(true).body).toEqual({ statusCode: 413, code: 'too_large', message: 'detail' });
  expect(refusal(false).body).toEqual({ statusCode: 413, code: 'too_large', message: 'Refused' });
});
