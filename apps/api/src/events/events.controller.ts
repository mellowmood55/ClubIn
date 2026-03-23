import { Body, Controller, Delete, Get, Param, Patch, Post, Req, UseGuards } from '@nestjs/common';
import { Res } from '@nestjs/common';
import { AttendanceService } from '../attendance/attendance.service';
import { MemberRoleGuard, RequiresMemberRole } from '../common/guards/member-role.guard';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { CreateEventDto } from './dto/create-event.dto';
import { CreateFeedbackDto } from './dto/create-feedback.dto';
import { AttendDto } from './dto/attend.dto';
import { RequestVerificationDto } from './dto/request-verification.dto';
import { UpdateEventStatusDto } from './dto/update-event-status.dto';
import { VerifyCodeDto } from './dto/verify-code.dto';
import { EventsService } from './events.service';

type ResponseLike = {
  setHeader: (name: string, value: string) => void;
  status: (code: number) => { send: (body: string) => void };
};

@Controller(['events', 'api/events'])
@UseGuards(JwtAuthGuard)
export class EventsController {
  constructor(
    private readonly eventsService: EventsService,
    private readonly attendanceService: AttendanceService,
  ) {}

  @Post()
  createEvent(
    @Req() req: { user: { id: string; role?: string } },
    @Body() dto: CreateEventDto,
  ) {
    return this.eventsService.createEvent(req.user, dto);
  }

  @Post(':id/check-in')
  checkIn(
    @Req() req: { user: { id: string } },
    @Param('id') eventId: string,
  ) {
    return this.eventsService.checkIn(req.user.id, eventId);
  }

  @Post(':id/register')
  registerEvent(
    @Req() req: { user: { id: string } },
    @Param('id') eventId: string,
  ) {
    return this.eventsService.registerEvent(req.user.id, eventId);
  }

  @Post(':id/request-verification')
  @UseGuards(JwtAuthGuard)
  requestVerification(
    @Req() req: { user: { id: string } },
    @Param('id') eventId: string,
    @Body() dto: RequestVerificationDto,
  ) {
    return this.eventsService.requestPaymentVerification(req.user.id, eventId, dto.referenceCode);
  }

  @Delete(':id')
  deleteEvent(
    @Req() req: { user: { id: string; role?: string } },
    @Param('id') eventId: string,
  ) {
    return this.eventsService.softDeleteEvent(req.user, eventId);
  }

  @Get('trash')
  getDeletedEvents(
    @Req() req: { user: { id: string; role?: string } },
  ) {
    return this.eventsService.listDeletedEvents(req.user);
  }

  @Post(':id/restore')
  @UseGuards(JwtAuthGuard, MemberRoleGuard)
  @RequiresMemberRole('CHAIRPERSON', 'SECRETARY')
  restoreEvent(
    @Req() req: { user: { id: string; role?: string } },
    @Param('id') eventId: string,
  ) {
    return this.eventsService.restoreEvent(req.user, eventId);
  }

  @Patch(':id/restore')
  @UseGuards(JwtAuthGuard, MemberRoleGuard)
  @RequiresMemberRole('CHAIRPERSON', 'SECRETARY')
  restoreEventPatch(
    @Req() req: { user: { id: string; role?: string } },
    @Param('id') eventId: string,
  ) {
    return this.eventsService.restoreEvent(req.user, eventId);
  }

  @Delete(':id/hard-delete')
  hardDeleteEvent(
    @Req() req: { user: { id: string; role?: string } },
    @Param('id') eventId: string,
  ) {
    return this.eventsService.hardDeleteEvent(req.user, eventId);
  }

  @Patch(':id/toggle-otp')
  toggleOtp(
    @Req() req: { user: { id: string; role?: string } },
    @Param('id') eventId: string,
  ) {
    return this.eventsService.toggleOtp(req.user, eventId);
  }

  @Patch(':id/status')
  @UseGuards(JwtAuthGuard, MemberRoleGuard)
  @RequiresMemberRole('CHAIRPERSON', 'SECRETARY')
  updateStatus(
    @Req() req: { user: { id: string; role?: string } },
    @Param('id') eventId: string,
    @Body() dto: UpdateEventStatusDto,
  ) {
    return this.eventsService.setOtpStatus(req.user, eventId, dto.isCheckInActive);
  }

  @Get('club/:clubId/my-rsvps')
  getMyRsvps(
    @Req() req: { user: { id: string } },
    @Param('clubId') clubId: string,
  ) {
    return this.eventsService.getMyRsvps(req.user.id, clubId);
  }

  @Get('club/:clubId/my-feedbacks')
  getMyFeedbacks(
    @Req() req: { user: { id: string } },
    @Param('clubId') clubId: string,
  ) {
    return this.eventsService.getMyFeedbacks(req.user.id, clubId);
  }

  @Get(':id/registrations')
  getRegistrations(
    @Req() req: { user: { id: string; role?: string } },
    @Param('id') eventId: string,
  ) {
    return this.eventsService.listRegisteredMembers(req.user, eventId);
  }

  @Get(':id/export-attendance')
  async exportAttendance(
    @Req() req: { user: { id: string; role?: string } },
    @Param('id') eventId: string,
    @Res() res: ResponseLike,
  ) {
    const payload = await this.eventsService.exportPresentAttendanceCsv(req.user, eventId);
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="${payload.fileName}"`);
    res.status(200).send(payload.csv);
  }

  @Patch(':id/registrations/:userId/reset-attempt')
  resetAttendanceAttempt(
    @Req() req: { user: { id: string; role?: string } },
    @Param('id') eventId: string,
    @Param('userId') userId: string,
  ) {
    return this.eventsService.resetAttendanceAttempt(req.user, eventId, userId);
  }

  @Patch(':id/registrations/:userId/mark-present')
  markPresentOverride(
    @Req() req: { user: { id: string; role?: string } },
    @Param('id') eventId: string,
    @Param('userId') userId: string,
  ) {
    return this.eventsService.markPresentOverride(req.user, eventId, userId);
  }

  @Get(':id/live-code')
  getLiveCode(
    @Req() req: { user: { id: string; role?: string } },
    @Param('id') eventId: string,
  ) {
    return this.attendanceService.getLiveCode(eventId, req.user);
  }

  @Post(':id/verify-code')
  async verifyCode(
    @Req() req: { user: { id: string } },
    @Param('id') eventId: string,
    @Body() dto: VerifyCodeDto,
  ) {
    await this.eventsService.assertOtpActiveForVerification(eventId);
    return this.attendanceService.verifyCode(eventId, req.user.id, dto.code);
  }

  @Post(':id/feedback')
  submitFeedback(
    @Req() req: { user: { id: string } },
    @Param('id') eventId: string,
    @Body() dto: CreateFeedbackDto,
  ) {
    return this.eventsService.submitFeedback(req.user.id, eventId, dto);
  }

  @Post(':id/attend')
  attend(
    @Param('id') eventId: string,
    @Body() dto: AttendDto,
  ) {
    return this.eventsService.attend(eventId, dto);
  }
}
