import { Logger, Module, OnModuleInit } from '@nestjs/common';
import { AttendanceModule } from '../attendance/attendance.module';
import { AuthModule } from '../auth/auth.module';
import { MemberRoleGuard } from '../common/guards/member-role.guard';
import { PrismaModule } from '../prisma/prisma.module';
import { EventsController } from './events.controller';
import { EventsService } from './events.service';

@Module({
  imports: [PrismaModule, AuthModule, AttendanceModule],
  controllers: [EventsController],
  providers: [EventsService, MemberRoleGuard],
})
export class EventsModule implements OnModuleInit {
  private readonly logger = new Logger(EventsModule.name);

  constructor(private readonly eventsService: EventsService) {}

  async onModuleInit() {
    try {
      await this.eventsService.purgeOldDeletedEvents();
    } catch (error) {
      this.logger.warn(`Skipping recycle-bin purge on startup: ${(error as Error).message}`);
    }
  }
}
