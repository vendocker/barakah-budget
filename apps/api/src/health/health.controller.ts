import type { HealthResponse } from '@barakah/shared';
import { Controller, Get, Inject, Res } from '@nestjs/common';
import { API_ENV } from '../config/config.module.js';
import type { ApiEnv } from '../config/env.schema.js';
import { Public } from '../auth/public.decorator.js';
import { PrismaService } from '../prisma/prisma.service.js';

/** The slice of the HTTP response the controller needs. */
interface StatusSettable {
  status(code: number): unknown;
}

@Public()
@Controller('health')
export class HealthController {
  constructor(
    @Inject(PrismaService) private readonly prisma: Pick<PrismaService, 'isUp'>,
    @Inject(API_ENV) private readonly env: ApiEnv,
  ) {}

  @Get()
  async check(@Res({ passthrough: true }) res: StatusSettable): Promise<HealthResponse> {
    const up = await this.prisma.isUp();
    if (!up) res.status(503);
    return {
      status: 'ok',
      version: this.env.APP_VERSION,
      env: this.env.APP_ENV,
      db: up ? 'up' : 'down',
    };
  }
}
