import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { AdminModule } from './admin/admin.module';
import { AuthModule } from './auth/auth.module';
import { ClubsModule } from './clubs/clubs.module';
import { EventsModule } from './events/events.module';
import { HealthController } from './health/health.controller';
import { MembershipsModule } from './memberships/memberships.module';
import { MpesaModule } from './mpesa/mpesa.module';
import { PrismaModule } from './prisma/prisma.module';
import { UsersModule } from './users/users.module';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true }),
    PrismaModule,
    AuthModule,
    AdminModule,
    ClubsModule,
    MembershipsModule,
    EventsModule,
    MpesaModule,
    UsersModule,
  ],
  controllers: [HealthController],
})
export class AppModule {}
