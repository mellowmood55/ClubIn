import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { PrismaModule } from '../prisma/prisma.module';
import { ClubMembershipsController } from './club-memberships.controller';
import { MembershipsController } from './memberships.controller';
import { MembershipsService } from './memberships.service';

@Module({
  imports: [PrismaModule, AuthModule],
  controllers: [MembershipsController, ClubMembershipsController],
  providers: [MembershipsService],
})
export class MembershipsModule {}
