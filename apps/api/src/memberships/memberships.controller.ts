import { Body, Controller, Get, Param, Patch, Req, UseGuards } from '@nestjs/common';
import { ClubMemberRole, MembershipStatus } from '@prisma/client';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { UpdateMembershipRoleDto } from './dto/update-membership-role.dto';
import { UpdateMembershipStatusDto } from './dto/update-membership-status.dto';
import { MembershipsService } from './memberships.service';

@Controller('memberships')
@UseGuards(JwtAuthGuard)
export class MembershipsController {
  constructor(private readonly membershipsService: MembershipsService) {}

  @Get('mine')
  getMyMemberships(@Req() req: { user: { id: string } }) {
    return this.membershipsService.getMyMemberships(req.user.id);
  }

  @Patch(':id/status')
  updateStatus(
    @Req() req: { user: { id: string } },
    @Param('id') membershipId: string,
    @Body() dto: UpdateMembershipStatusDto,
  ) {
    return this.membershipsService.updateMembershipStatus(
      req.user.id,
      membershipId,
      dto.status as MembershipStatus,
    );
  }

  @Patch(':id/role')
  updateRole(
    @Req() req: { user: { id: string; role?: string } },
    @Param('id') membershipId: string,
    @Body() dto: UpdateMembershipRoleDto,
  ) {
    return this.membershipsService.updateMembershipRole(
      req.user.id,
      req.user.role ?? null,
      membershipId,
      dto.clubRole as ClubMemberRole,
    );
  }
}
