import {
  type AcceptedInvite,
  type AuthorName,
  type AuthUser,
  type CreatedHousehold,
  type CreatedInvite,
  type CreateHouseholdRequest,
  CreateHouseholdRequestSchema,
  type CreateInviteRequest,
  CreateInviteRequestSchema,
  type LeaveHouseholdRequest,
  LeaveHouseholdRequestSchema,
  type Member,
  type PendingInvite,
} from '@barakah/shared';
import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Inject,
  Param,
  ParseUUIDPipe,
  Post,
} from '@nestjs/common';
import { z } from 'zod';
import { CurrentUser } from '../auth/current-user.decorator.js';
import { ZodValidationPipe } from '../common/zod-validation.pipe.js';
import { householdError } from './household-errors.js';
import { HouseholdsService } from './households.service.js';

/** A malformed id belongs to nobody. */
const IdPipe = new ParseUUIDPipe({ exceptionFactory: () => householdError('not_member') });

@Controller()
export class HouseholdsController {
  constructor(@Inject(HouseholdsService) private readonly households: HouseholdsService) {}

  @Post('households')
  create(
    @CurrentUser() user: AuthUser,
    @Body(new ZodValidationPipe(CreateHouseholdRequestSchema)) body: CreateHouseholdRequest,
  ): Promise<CreatedHousehold> {
    return this.households.create(user.id, body.name);
  }

  @Post('households/:id/invites')
  createInvite(
    @CurrentUser() user: AuthUser,
    @Param('id', IdPipe) id: string,
    @Body(new ZodValidationPipe(CreateInviteRequestSchema)) body: CreateInviteRequest,
  ): Promise<CreatedInvite> {
    return this.households.createInvite(user.id, id, body.role);
  }

  @Get('households/:id/invites')
  invites(
    @CurrentUser() user: AuthUser,
    @Param('id', IdPipe) id: string,
  ): Promise<PendingInvite[]> {
    return this.households.invites(user.id, id);
  }

  @Delete('households/:id/invites/:inviteId')
  @HttpCode(204)
  async cancelInvite(
    @CurrentUser() user: AuthUser,
    @Param('id', IdPipe) id: string,
    @Param('inviteId') inviteId: string,
  ): Promise<void> {
    // A malformed id is no invite, so there is nothing to cancel.
    if (z.uuid().safeParse(inviteId).success) {
      await this.households.cancelInvite(user.id, id, inviteId);
    }
  }

  @Post('invites/:token/accept')
  @HttpCode(200)
  acceptInvite(
    @CurrentUser() user: AuthUser,
    @Param('token') token: string,
  ): Promise<AcceptedInvite> {
    return this.households.acceptInvite(user.id, token);
  }

  @Get('households/:id/members')
  members(@CurrentUser() user: AuthUser, @Param('id', IdPipe) id: string): Promise<Member[]> {
    return this.households.members(user.id, id);
  }

  @Get('households/:id/author-names')
  authorNames(
    @CurrentUser() user: AuthUser,
    @Param('id', IdPipe) id: string,
  ): Promise<AuthorName[]> {
    return this.households.authorNames(user.id, id);
  }

  @Delete('households/:id/members/:userId')
  @HttpCode(204)
  removeMember(
    @CurrentUser() user: AuthUser,
    @Param('id', IdPipe) id: string,
    @Param('userId', IdPipe) userId: string,
  ): Promise<void> {
    return this.households.removeMember(user.id, id, userId);
  }

  @Post('households/:id/leave')
  @HttpCode(204)
  leave(
    @CurrentUser() user: AuthUser,
    @Param('id', IdPipe) id: string,
    @Body(new ZodValidationPipe(LeaveHouseholdRequestSchema)) body: LeaveHouseholdRequest,
  ): Promise<void> {
    return this.households.leave(user.id, id, body.deleteIfLast);
  }
}
