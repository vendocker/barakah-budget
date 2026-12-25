import { type ExecutionContext, HttpException, HttpStatus, Injectable } from '@nestjs/common';
import { ThrottlerGuard, type ThrottlerLimitDetail } from '@nestjs/throttler';

export const DAY_MS = 24 * 60 * 60 * 1000;

/** Says which limit was reached: trying again in a minute does not help with the one for a day. */
@Injectable()
export class AuthThrottlerGuard extends ThrottlerGuard {
  protected override async throwThrottlingException(
    context: ExecutionContext,
    detail: ThrottlerLimitDetail,
  ): Promise<void> {
    if (detail.ttl !== DAY_MS) return super.throwThrottlingException(context, detail);
    throw new HttpException(
      { message: 'No more codes can be sent today', code: 'sms_limit_reached' },
      HttpStatus.TOO_MANY_REQUESTS,
    );
  }
}
