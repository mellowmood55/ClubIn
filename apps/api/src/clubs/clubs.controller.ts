import { Body, Controller, Get, Param, Patch, Post, Req, UseGuards } from '@nestjs/common';
import { UserRole } from '@prisma/client';
import { AuthService } from '../auth/auth.service';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { Roles } from '../auth/roles.decorator';
import { RolesGuard } from '../auth/roles.guard';
import { MemberRoleGuard, RequiresMemberRole } from '../common/guards/member-role.guard';
import { ClubsService } from './clubs.service';
import { CreateAnnouncementDto } from './dto/create-announcement.dto';
import { CreateClubDto } from './dto/create-club.dto';
import { CreateExpenseDto } from './dto/create-expense.dto';
import { CreateResourceDto } from './dto/create-resource.dto';
import { UpdateClubBrandingDto } from './dto/update-club-branding.dto';

@Controller(['clubs', 'api/clubs'])
export class ClubsController {
  constructor(
    private readonly clubsService: ClubsService,
    private readonly authService: AuthService,
  ) {}

  @Get()
  async listClubs(@Req() req: { headers?: { authorization?: string } }) {
    const authHeader = req.headers?.authorization;
    const token = authHeader?.startsWith('Bearer ') ? authHeader.slice(7) : null;
    const user = token ? await this.authService.resolveUserFromAccessToken(token) : null;
    return this.clubsService.listClubs(user?.id ?? null);
  }

  @Get(':id')
  async getClubById(
    @Param('id') id: string,
    @Req() req: { headers?: { authorization?: string } },
  ) {
    const authHeader = req.headers?.authorization;
    const token = authHeader?.startsWith('Bearer ') ? authHeader.slice(7) : null;
    const user = token ? await this.authService.resolveUserFromAccessToken(token) : null;
    return this.clubsService.getClubById(id, user?.id ?? null);
  }

  @Post()
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.PATRON, UserRole.ADMIN)
  createClub(@Req() req: { user: { id: string } }, @Body() dto: CreateClubDto) {
    return this.clubsService.createClub(req.user.id, dto);
  }

  @Patch(':id/branding')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.PATRON, UserRole.ADMIN)
  updateClubBranding(
    @Req() req: { user: { id: string; role?: string } },
    @Param('id') clubId: string,
    @Body() dto: UpdateClubBrandingDto,
  ) {
    return this.clubsService.updateClubBranding(req.user, clubId, dto);
  }

  @Get(':id/financials')
  @UseGuards(JwtAuthGuard, MemberRoleGuard)
  @RequiresMemberRole('CHAIRPERSON', 'TREASURER')
  getClubFinancials(
    @Req() req: { user: { id: string; role?: string } },
    @Param('id') clubId: string,
  ) {
    return this.clubsService.getClubFinancials(req.user, clubId);
  }

  @Get(':id/notifications')
  @UseGuards(JwtAuthGuard, MemberRoleGuard)
  @RequiresMemberRole('CHAIRPERSON', 'TREASURER')
  getTreasuryNotifications(
    @Req() req: { user: { id: string; role?: string } },
    @Param('id') clubId: string,
  ) {
    return this.clubsService.getTreasuryNotifications(req.user, clubId);
  }

  @Get(':id/feedback-insights')
  @UseGuards(JwtAuthGuard)
  getFeedbackInsights(
    @Req() req: { user: { id: string; role?: string } },
    @Param('id') clubId: string,
  ) {
    return this.clubsService.getFeedbackInsights(req.user, clubId);
  }

  @Get(':id/leaderboard')
  getLeaderboard(@Param('id') clubId: string) {
    return this.clubsService.getClubLeaderboard(clubId);
  }

  @Get('user/notifications')
  @UseGuards(JwtAuthGuard)
  getMyNotifications(@Req() req: { user: { id: string } }) {
    return this.clubsService.getMyNotifications(req.user.id);
  }

  @Patch('user/notifications/:id/read')
  @UseGuards(JwtAuthGuard)
  markNotificationAsRead(
    @Req() req: { user: { id: string } },
    @Param('id') notificationId: string,
  ) {
    return this.clubsService.markNotificationAsRead(req.user.id, notificationId);
  }

  @Post(':id/announcements')
  @UseGuards(JwtAuthGuard, MemberRoleGuard)
  @RequiresMemberRole('SECRETARY', 'CHAIRPERSON')
  createAnnouncement(
    @Req() req: { user: { id: string; role?: string } },
    @Param('id') clubId: string,
    @Body() dto: CreateAnnouncementDto,
  ) {
    return this.clubsService.createAnnouncement(req.user, clubId, dto);
  }

  @Get(':id/announcements')
  getAnnouncements(@Param('id') clubId: string) {
    return this.clubsService.getClubAnnouncements(clubId);
  }

  @Post(':id/resources')
  @UseGuards(JwtAuthGuard, MemberRoleGuard)
  @RequiresMemberRole('CHAIRPERSON', 'VICE_CHAIR', 'SECRETARY', 'TREASURER')
  createResource(
    @Req() req: { user: { id: string; role?: string } },
    @Param('id') clubId: string,
    @Body() dto: CreateResourceDto,
  ) {
    return this.clubsService.createResource(req.user, clubId, dto);
  }

  @Get(':id/resources')
  @UseGuards(JwtAuthGuard)
  getResources(
    @Req() req: { user: { id: string; role?: string } },
    @Param('id') clubId: string,
  ) {
    return this.clubsService.getClubResources(req.user, clubId);
  }

  @Patch(':id/finance/verify/:rsvpId')
  @UseGuards(JwtAuthGuard, MemberRoleGuard)
  @RequiresMemberRole('CHAIRPERSON', 'TREASURER')
  verifyFinancePayment(
    @Req() req: { user: { id: string; role?: string } },
    @Param('id') clubId: string,
    @Param('rsvpId') rsvpId: string,
  ) {
    return this.clubsService.verifyFinancePayment(req.user, clubId, rsvpId);
  }

  @Post(':id/expenses')
  @UseGuards(JwtAuthGuard, MemberRoleGuard)
  @RequiresMemberRole('CHAIRPERSON', 'TREASURER')
  createExpense(
    @Req() req: { user: { id: string; role?: string } },
    @Param('id') clubId: string,
    @Body() dto: CreateExpenseDto,
  ) {
    return this.clubsService.createClubExpense(req.user, clubId, dto);
  }

  @Get(':id/expenses')
  @UseGuards(JwtAuthGuard, MemberRoleGuard)
  @RequiresMemberRole('CHAIRPERSON', 'TREASURER')
  getExpenses(
    @Req() req: { user: { id: string; role?: string } },
    @Param('id') clubId: string,
  ) {
    return this.clubsService.getClubExpenses(req.user, clubId);
  }
}
