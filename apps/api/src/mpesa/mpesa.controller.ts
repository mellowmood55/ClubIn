import { Body, Controller, Get, Param, Post, Req, UseGuards } from '@nestjs/common';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { StkPushDto } from './dto/stk-push.dto';
import { MpesaService } from './mpesa.service';

@Controller('api/mpesa')
export class MpesaController {
  constructor(private readonly mpesaService: MpesaService) {}

  @Post('stk-push')
  @UseGuards(JwtAuthGuard)
  stkPush(
    @Req() req: { user: { id: string } },
    @Body() dto: StkPushDto,
  ) {
    return this.mpesaService.stkPush(req.user.id, dto.clubId, dto.eventId, dto.phoneNumber);
  }

  @Post('callback')
  callback(@Body() payload: unknown) {
    return this.mpesaService.handleCallback(payload as Record<string, unknown>);
  }

  @Get('status/:checkoutRequestId')
  @UseGuards(JwtAuthGuard)
  status(
    @Req() req: { user: { id: string } },
    @Param('checkoutRequestId') checkoutRequestId: string,
  ) {
    return this.mpesaService.getPaymentStatus(req.user.id, checkoutRequestId);
  }
}
