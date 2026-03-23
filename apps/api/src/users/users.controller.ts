import { Controller, Get, Req, UseGuards } from '@nestjs/common';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { UsersService } from './users.service';

@Controller(['users', 'api/users'])
@UseGuards(JwtAuthGuard)
export class UsersController {
  constructor(private readonly usersService: UsersService) {}

  @Get('me/attendance-history')
  getMyAttendanceHistory(@Req() req: { user: { id: string } }) {
    return this.usersService.getAttendanceHistory(req.user.id);
  }

  @Get('me/innovation-points')
  getMyInnovationPoints(@Req() req: { user: { id: string } }) {
    return this.usersService.getInnovationPoints(req.user.id);
  }
}
