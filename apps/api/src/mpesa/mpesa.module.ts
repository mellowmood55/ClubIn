import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { AuthModule } from '../auth/auth.module';
import { PrismaModule } from '../prisma/prisma.module';
import { MpesaController } from './mpesa.controller';
import { MpesaService } from './mpesa.service';

@Module({
  imports: [ConfigModule, PrismaModule, AuthModule],
  controllers: [MpesaController],
  providers: [MpesaService],
})
export class MpesaModule {}
