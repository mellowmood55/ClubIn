import { BadRequestException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { randomBytes } from 'crypto';
import { authenticator } from 'otplib';
import { PrismaService } from '../prisma/prisma.service';

type Actor = { id: string; role?: string };

@Injectable()
export class AttendanceService {
  constructor(private readonly prisma: PrismaService) {}

  private createSecret() {
    if (typeof authenticator.generateSecret === 'function') {
      return authenticator.generateSecret();
    }

    return randomBytes(20).toString('hex');
  }

  private normalizeCode(code: string) {
    const normalized = code.trim().replace(/\s+/g, '');
    if (!/^\d{6}$/.test(normalized)) {
      throw new BadRequestException('Code must be a 6-digit number');
    }

    return normalized;
  }

  private verifyTotp(code: string, secret: string) {
    if (typeof authenticator.verify === 'function') {
      return authenticator.verify({ token: code, secret });
    }

    if (typeof authenticator.check === 'function') {
      return authenticator.check(code, secret);
    }

    return false;
  }

  private async assertLiveCodeAccess(eventId: string, actor: Actor) {
    const event = await this.prisma.event.findUnique({
      where: { id: eventId },
      select: {
        id: true,
        title: true,
        deletedAt: true,
        otpSecret: true,
        isCheckInActive: true,
        clubId: true,
        club: {
          select: {
            createdById: true,
          },
        },
      },
    });

    if (!event || event.deletedAt) {
      throw new NotFoundException('Event not found');
    }

    if (actor.role === 'ADMIN') {
      return event;
    }

    if (actor.role === 'STUDENT') {
      if (!event.isCheckInActive) {
        throw new ForbiddenException('Check-in is not active right now');
      }

      const rsvp = await this.prisma.eventRsvp.findUnique({
        where: {
          userId_eventId: {
            userId: actor.id,
            eventId,
          },
        },
        select: {
          paymentStatus: true,
        },
      });

      const hasConfirmedRsvp =
        rsvp?.paymentStatus === 'COMPLETED' ||
        rsvp?.paymentStatus === 'PAID' ||
        rsvp?.paymentStatus === 'ATTENDED';

      if (!hasConfirmedRsvp) {
        throw new ForbiddenException('Confirmed RSVP required to view the live code');
      }

      return event;
    }

    if (actor.role === 'PATRON' && event.club.createdById === actor.id) {
      return event;
    }

    throw new ForbiddenException('Not allowed to access live attendance code');
  }

  async getLiveCode(eventId: string, actor: Actor) {
    authenticator.options = { step: 60, window: 1 };

    const event = await this.assertLiveCodeAccess(eventId, actor);
    let secret = event.otpSecret;

    if (!secret) {
      secret = this.createSecret();
      await this.prisma.event.update({
        where: { id: event.id },
        data: { otpSecret: secret },
      });
    }

    const code = authenticator.generate(secret);
    const now = Date.now();
    const expiresAt = (Math.floor(now / 60_000) + 1) * 60_000;
    const millisLeft = expiresAt - now;

    return {
      eventId: event.id,
      eventTitle: event.title,
      code,
      refreshInSeconds: Math.ceil(millisLeft / 1000),
      expiresAt,
      generatedAt: new Date(now).toISOString(),
    };
  }

  async verifyCode(eventId: string, userId: string, rawCode: string) {
    authenticator.options = { step: 60, window: 1 };

    const event = await this.prisma.event.findUnique({
      where: { id: eventId },
      select: {
        id: true,
        title: true,
        startsAt: true,
        deletedAt: true,
        otpSecret: true,
        clubId: true,
      },
    });

    if (!event || event.deletedAt) {
      throw new NotFoundException('Event not found');
    }

    if (!event.otpSecret) {
      throw new BadRequestException('No live code configured for this event yet');
    }

    if (new Date() < event.startsAt) {
      throw new BadRequestException('Event has not started yet.');
    }

    const rsvp = await this.prisma.eventRsvp.findUnique({
      where: {
        userId_eventId: {
          userId,
          eventId,
        },
      },
      select: {
        id: true,
        paymentStatus: true,
        attendanceStatus: true,
        user: {
          select: {
            fullName: true,
            email: true,
          },
        },
      },
    });

    if (!rsvp) {
      throw new ForbiddenException('Not on guest list');
    }

    if (rsvp.attendanceStatus !== 'NOT_ATTEMPTED') {
      throw new ForbiddenException({
        message: 'Attempt already used. Please see the Patron to reset your attempt.',
        attendanceStatus: rsvp.attendanceStatus,
      });
    }

    const code = this.normalizeCode(rawCode);
    const isValid = this.verifyTotp(code, event.otpSecret);

    if (!isValid) {
      await this.prisma.eventRsvp.update({
        where: {
          userId_eventId: {
            userId,
            eventId,
          },
        },
        data: {
          attendanceStatus: 'FAILED',
        },
      });

      throw new BadRequestException({
        message: 'Incorrect',
        attendanceStatus: 'FAILED',
      });
    }

    if (rsvp.paymentStatus !== 'ATTENDED') {
      await this.prisma.eventRsvp.update({
        where: {
          userId_eventId: {
            userId,
            eventId,
          },
        },
        data: {
          paymentStatus: 'ATTENDED',
          attendanceStatus: 'PRESENT',
        },
      });
    } else {
      await this.prisma.eventRsvp.update({
        where: {
          userId_eventId: {
            userId,
            eventId,
          },
        },
        data: {
          attendanceStatus: 'PRESENT',
        },
      });
    }

    const attendance = await this.prisma.attendance.upsert({
      where: {
        userId_eventId: {
          userId,
          eventId,
        },
      },
      update: {
        scannedAt: new Date(),
      },
      create: {
        userId,
        eventId,
      },
      select: {
        scannedAt: true,
      },
    });

    // Increment user's points for this club (10 points for attendance)
    await this.prisma.membership.update({
      where: {
        userId_clubId: {
          userId,
          clubId: event.clubId,
        },
      },
      data: {
        points: {
          increment: 10,
        },
      },
    });

    return {
      success: true,
      eventId,
      eventTitle: event.title,
      studentName: rsvp.user.fullName || rsvp.user.email,
      attendedAt: attendance.scannedAt.toISOString(),
      status: 'ATTENDED',
      attendanceStatus: 'PRESENT',
    };
  }
}
