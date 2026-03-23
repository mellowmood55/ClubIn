import { Controller, Get, Param, Post, Req, UseGuards } from '@nestjs/common';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { MembershipsService } from './memberships.service';

@Controller('clubs')
@UseGuards(JwtAuthGuard)
export class ClubMembershipsController {
  constructor(private readonly membershipsService: MembershipsService) {}

  @Post(':clubId/join')
  joinClub(
    @Req() req: { user: { id: string } },
    @Param('clubId') clubId: string,
  ) {
    return this.membershipsService.joinClub(req.user.id, clubId);
  }

  @Get(':clubId/requests')
  getClubRequests(
    @Req() req: { user: { id: string } },
    @Param('clubId') clubId: string,
  ) {
    return this.membershipsService.getClubRequests(req.user.id, clubId);
  }

  @Get(':clubId/members')
  getClubMembers(
    @Req() req: { user: { id: string; role?: string } },
    @Param('clubId') clubId: string,
  ) {
    return this.membershipsService.getClubMembers(req.user.id, req.user.role ?? null, clubId);
  }

  @Get(':clubId/memberships')
  findAllByClub(
    @Req() req: { user: { id: string; role?: string } },
    @Param('clubId') clubId: string,
  ) {
    return this.membershipsService.findAllByClub(req.user.id, req.user.role ?? null, clubId);
  }
}
