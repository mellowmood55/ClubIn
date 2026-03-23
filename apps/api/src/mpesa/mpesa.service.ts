import { BadRequestException, Injectable, InternalServerErrorException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import axios from 'axios';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class MpesaService {
  constructor(
    private readonly config: ConfigService,
    private readonly prisma: PrismaService,
  ) {}

  private normalizePhoneNumber(phoneNumber: string) {
    const stripped = phoneNumber.replace(/\s+/g, '');

    if (stripped.startsWith('+254')) return stripped.slice(1);
    if (stripped.startsWith('254')) return stripped;
    if (stripped.startsWith('0')) return `254${stripped.slice(1)}`;

    throw new BadRequestException('Invalid phone number format');
  }

  private getTimestamp() {
    const now = new Date();
    const pad = (value: number) => String(value).padStart(2, '0');

    return `${now.getFullYear()}${pad(now.getMonth() + 1)}${pad(now.getDate())}${pad(now.getHours())}${pad(now.getMinutes())}${pad(now.getSeconds())}`;
  }

  async getAccessToken() {
    const consumerKey = this.config.get<string>('MPESA_CONSUMER_KEY');
    const consumerSecret = this.config.get<string>('MPESA_CONSUMER_SECRET');

    if (!consumerKey || !consumerSecret) {
      throw new InternalServerErrorException('M-Pesa credentials are not configured');
    }

    const auth = Buffer.from(`${consumerKey}:${consumerSecret}`).toString('base64');

    const response = await axios.get(
      'https://sandbox.safaricom.co.ke/oauth/v1/generate?grant_type=client_credentials',
      {
        headers: {
          Authorization: `Basic ${auth}`,
        },
      },
    );

    return response.data?.access_token as string;
  }

  async stkPush(userId: string, clubId: string, eventId: string, phoneNumber: string) {
    const event = await this.prisma.event.findFirst({
      where: {
        id: eventId,
        clubId,
      },
      select: {
        id: true,
        title: true,
        price: true,
      },
    });

    if (!event) {
      throw new BadRequestException('Event not found for this club');
    }

    const amount = Number(event.price);
    if (!Number.isFinite(amount) || amount <= 0) {
      throw new BadRequestException('This event is free and does not require payment');
    }

    const shortcode = this.config.get<string>('MPESA_SHORTCODE') || '174379';
    const passkey = this.config.get<string>('MPESA_PASSKEY');
    const callbackUrl = this.config.get<string>('MPESA_CALLBACK_URL');

    if (!passkey || !callbackUrl) {
      throw new InternalServerErrorException('M-Pesa passkey/callback URL is not configured');
    }

    const normalizedPhone = this.normalizePhoneNumber(phoneNumber);
    const timestamp = this.getTimestamp();
    const password = Buffer.from(`${shortcode}${passkey}${timestamp}`).toString('base64');
    const accessToken = await this.getAccessToken();

    const response = await axios.post(
      'https://sandbox.safaricom.co.ke/mpesa/stkpush/v1/processrequest',
      {
        BusinessShortCode: shortcode,
        Password: password,
        Timestamp: timestamp,
        TransactionType: 'CustomerPayBillOnline',
        Amount: Math.ceil(amount),
        PartyA: normalizedPhone,
        PartyB: shortcode,
        PhoneNumber: normalizedPhone,
        CallBackURL: callbackUrl,
        AccountReference: `club-${clubId.slice(0, 8)}-event-${eventId.slice(0, 8)}`,
        TransactionDesc: `Ticket payment for ${event.title}`,
      },
      {
        headers: {
          Authorization: `Bearer ${accessToken}`,
        },
      },
    );

    const checkoutRequestId = response.data?.CheckoutRequestID as string | undefined;
    const merchantRequestId = response.data?.MerchantRequestID as string | undefined;

    await this.prisma.eventRsvp.upsert({
      where: {
        userId_eventId: {
          userId,
          eventId,
        },
      },
      update: {
        paymentStatus: 'PENDING',
        amount,
        currency: 'KES',
        phoneNumber: normalizedPhone,
        checkoutRequestId: checkoutRequestId ?? null,
        merchantRequestId: merchantRequestId ?? null,
      },
      create: {
        userId,
        eventId,
        paymentStatus: 'PENDING',
        amount,
        currency: 'KES',
        phoneNumber: normalizedPhone,
        checkoutRequestId: checkoutRequestId ?? null,
        merchantRequestId: merchantRequestId ?? null,
      },
    });

    return {
      checkoutRequestId,
      merchantRequestId,
      responseCode: response.data?.ResponseCode,
      responseDescription: response.data?.ResponseDescription,
      customerMessage: response.data?.CustomerMessage,
    };
  }

  async handleCallback(payload: Record<string, unknown>) {
    const callback = ((payload.Body as Record<string, unknown> | undefined)?.stkCallback ??
      {}) as Record<string, unknown>;

    const resultCode = Number(callback.ResultCode ?? -1);
    const checkoutRequestId = String(callback.CheckoutRequestID ?? '');

    if (!checkoutRequestId) {
      return { received: true, updated: false, reason: 'Missing CheckoutRequestID' };
    }

    if (resultCode === 0) {
      await this.prisma.eventRsvp.updateMany({
        where: { checkoutRequestId },
        data: { paymentStatus: 'COMPLETED' },
      });

      return { received: true, updated: true, paymentStatus: 'COMPLETED' };
    }

    await this.prisma.eventRsvp.updateMany({
      where: { checkoutRequestId },
      data: { paymentStatus: 'FAILED' },
    });

    return { received: true, updated: true, paymentStatus: 'FAILED' };
  }

  async getPaymentStatus(userId: string, checkoutRequestId: string) {
    const rsvp = await this.prisma.eventRsvp.findFirst({
      where: {
        userId,
        checkoutRequestId,
      },
      select: {
        id: true,
        paymentStatus: true,
        eventId: true,
        updatedAt: true,
      },
    });

    if (!rsvp) {
      throw new BadRequestException('Payment request not found');
    }

    return {
      paymentStatus: rsvp.paymentStatus,
      isPaid: rsvp.paymentStatus === 'PAID' || rsvp.paymentStatus === 'COMPLETED',
      eventId: rsvp.eventId,
      updatedAt: rsvp.updatedAt,
    };
  }
}
