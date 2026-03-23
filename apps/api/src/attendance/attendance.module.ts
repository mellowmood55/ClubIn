import { Module } from '@nestjs/common';
import { PrismaModule } from '../prisma/prisma.module';
import { AttendanceService } from './attendance.service';

@Module({
  imports: [PrismaModule],
  providers: [AttendanceService],
  exports: [AttendanceService],
})
export class AttendanceModule {}
