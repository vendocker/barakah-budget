import {
  type ArgumentsHost,
  Catch,
  HttpException,
  InternalServerErrorException,
  Logger,
} from '@nestjs/common';
import { BaseExceptionFilter } from '@nestjs/core';

/** For refusals that did not say more themselves. */
const CODES: Record<number, string> = {
  400: 'bad_request',
  401: 'signed_out',
  403: 'forbidden',
  404: 'not_found',
  413: 'too_large',
  429: 'rate_limited',
};

/** Gives every error a `code`, which clients go by instead of the message. */
@Catch()
export class ErrorCodeFilter extends BaseExceptionFilter {
  private readonly logger = new Logger(ErrorCodeFilter.name);

  override catch(error: unknown, host: ArgumentsHost): void {
    super.catch(withCode(error) ?? this.unexpected(error), host);
  }

  /** What went wrong is for the log only. */
  private unexpected(error: unknown): HttpException {
    this.logger.error(error);
    return new InternalServerErrorException({
      statusCode: 500,
      message: 'Internal server error',
      code: 'internal',
    });
  }
}

/** An answer with its code; null when the error is not meant for the client. */
function withCode(error: unknown): HttpException | null {
  if (error instanceof HttpException) {
    const body = error.getResponse();
    if (typeof body === 'object' && 'code' in body) return error;
    const status = error.getStatus();
    if (status >= 500) return null;
    const details = typeof body === 'string' ? { message: body } : body;
    return new HttpException({ statusCode: status, code: codeFor(status), ...details }, status);
  }
  // From the body parser, before any route: the body was too large, say.
  const { statusCode, message, expose } = (error ?? {}) as {
    statusCode?: unknown;
    message?: string;
    expose?: boolean;
  };
  if (typeof statusCode !== 'number' || statusCode < 400 || statusCode >= 500) return null;
  return new HttpException(
    { statusCode, code: codeFor(statusCode), message: expose === false ? 'Refused' : message },
    statusCode,
  );
}

const codeFor = (status: number): string => CODES[status] ?? 'bad_request';
