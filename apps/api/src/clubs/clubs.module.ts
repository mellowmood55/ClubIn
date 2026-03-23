import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { MemberRoleGuard } from '../common/guards/member-role.guard';
import { ClubsController } from './clubs.controller';
import { ClubsService } from './clubs.service';

@Module({
  imports: [AuthModule],
  controllers: [ClubsController],
  providers: [ClubsService, MemberRoleGuard],
})
export class ClubsModule {}
