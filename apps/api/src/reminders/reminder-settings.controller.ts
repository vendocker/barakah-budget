import {
  type AuthUser,
  type ReminderSettings,
  ReminderSettingsSchema,
  type UpdateReminderSettingsRequest,
  UpdateReminderSettingsRequestSchema,
} from '@barakah/shared';
import { BadRequestException, Body, Controller, Get, Inject, Patch } from '@nestjs/common';
import { CurrentUser } from '../auth/current-user.decorator.js';
import { ZodValidationPipe } from '../common/zod-validation.pipe.js';
import { PrismaService } from '../prisma/prisma.service.js';

/** The signed-in user's own reminder settings. */
@Controller('me/reminders')
export class ReminderSettingsController {
  constructor(@Inject(PrismaService) private readonly prisma: PrismaService) {}

  @Get()
  async read(@CurrentUser() user: AuthUser): Promise<ReminderSettings> {
    return ReminderSettingsSchema.parse(
      await this.prisma.user.findUniqueOrThrow({ where: { id: user.id } }),
    );
  }

  @Patch()
  async update(
    @CurrentUser() user: AuthUser,
    @Body(new ZodValidationPipe(UpdateReminderSettingsRequestSchema))
    body: UpdateReminderSettingsRequest,
  ): Promise<ReminderSettings> {
    if (body.timezone !== undefined && !(await this.isTimezone(body.timezone))) {
      throw new BadRequestException({ message: 'Unknown timezone', code: 'unknown_timezone' });
    }
    return ReminderSettingsSchema.parse(
      await this.prisma.user.update({ where: { id: user.id }, data: body }),
    );
  }

  /**
   * Both must know it: the months are worked out here, and who is due in the database, where one
   * unknown zone would stop the reminders of everyone.
   */
  private async isTimezone(name: string): Promise<boolean> {
    try {
      new Intl.DateTimeFormat('en', { timeZone: name });
    } catch {
      return false;
    }
    const found = await this.prisma.$queryRaw<unknown[]>`
      SELECT 1 FROM pg_timezone_names WHERE name = ${name}`;
    return found.length > 0;
  }
}
