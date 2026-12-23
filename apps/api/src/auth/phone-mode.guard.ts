import { type CanActivate, Inject, Injectable, NotFoundException } from '@nestjs/common';
import { API_ENV } from '../config/config.module.js';
import type { ApiEnv } from '../config/env.schema.js';

/** The phone routes exist only with AUTH_MODE=phone. */
@Injectable()
export class PhoneModeGuard implements CanActivate {
  constructor(@Inject(API_ENV) private readonly env: ApiEnv) {}

  canActivate(): boolean {
    if (this.env.AUTH_MODE !== 'phone') throw new NotFoundException();
    return true;
  }
}
