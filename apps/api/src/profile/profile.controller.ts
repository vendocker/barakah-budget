import {
  type AuthUser,
  AuthUserSchema,
  type UpdateProfileRequest,
  UpdateProfileRequestSchema,
} from '@barakah/shared';
import { Body, Controller, Inject, Patch } from '@nestjs/common';
import { CurrentUser } from '../auth/current-user.decorator.js';
import { ZodValidationPipe } from '../common/zod-validation.pipe.js';
import { PrismaService } from '../prisma/prisma.service.js';

@Controller('me')
export class ProfileController {
  constructor(@Inject(PrismaService) private readonly prisma: PrismaService) {}

  /** Changes the signed-in user's own profile. */
  @Patch()
  async update(
    @CurrentUser() user: AuthUser,
    @Body(new ZodValidationPipe(UpdateProfileRequestSchema)) body: UpdateProfileRequest,
  ): Promise<AuthUser> {
    return AuthUserSchema.parse(
      await this.prisma.user.update({ where: { id: user.id }, data: body }),
    );
  }
}
