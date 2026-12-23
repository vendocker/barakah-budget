import { type CanActivate, Inject, Injectable, NotFoundException } from '@nestjs/common';
import { API_ENV } from '../config/config.module.js';
import type { ApiEnv } from '../config/env.schema.js';

/** The Google routes exist only when both Google variables are set. */
@Injectable()
export class GoogleEnabledGuard implements CanActivate {
  constructor(@Inject(API_ENV) private readonly env: ApiEnv) {}

  canActivate(): boolean {
    if (!this.env.GOOGLE_CLIENT_ID || !this.env.GOOGLE_CLIENT_SECRET) throw new NotFoundException();
    return true;
  }
}
