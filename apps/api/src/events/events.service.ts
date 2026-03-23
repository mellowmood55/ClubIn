import { BadRequestException, ForbiddenException, HttpException, Injectable, InternalServerErrorException, NotFoundException } from '@nestjs/common';
import { randomBytes } from 'crypto';
import { Parser } from 'json2csv';
import { PrismaService } from '../prisma/prisma.service';
import { CreateEventDto } from './dto/create-event.dto';
import { CreateFeedbackDto } from './dto/create-feedback.dto';
import { AttendDto } from './dto/attend.dto';

@Injectable()
export class EventsService {
  constructor(private readonly prisma: PrismaService) {}

  private ensurePatronOrAdmin(user: { id: string; role?: string }) {
    if (user.role !== 'PATRON' && user.role !== 'ADMIN') {
      throw new ForbiddenException('Only patron/admin can manage recycle bin events');
    }
  }

  async getMyRsvps(userId: string, clubId: string) {
    const rsvps = await this.prisma.eventRsvp.findMany({
      where: {
        userId,
        event: {
          clubId,
          deletedAt: null,
        },
      },
      select: {
        eventId: true,
        paymentStatus: true,
        attendanceStatus: true,
      },
    });

    return {
      clubId,
      rsvps,
    };
  }

  async listRegisteredMembers(user: { id: string; role?: string }, eventId: string) {
    const event = await this.prisma.event.findUnique({
      where: { id: eventId },
      select: {
        id: true,
        title: true,
        deletedAt: true,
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

    const isAdmin = user.role === 'ADMIN';
    const isPatronOwner = user.role === 'PATRON' && event.club.createdById === user.id;

    if (!isAdmin && !isPatronOwner) {
      throw new ForbiddenException('Only patron/admin can view registered members');
    }

    const members = await this.prisma.eventRsvp.findMany({
      where: {
        eventId,
      },
      orderBy: {
        createdAt: 'asc',
      },
      select: {
        id: true,
        paymentStatus: true,
        attendanceStatus: true,
        createdAt: true,
        user: {
          select: {
            id: true,
            fullName: true,
            email: true,
            attendances: {
              where: {
                eventId,
              },
              orderBy: {
                scannedAt: 'desc',
              },
              take: 1,
              select: {
                scannedAt: true,
              },
            },
          },
        },
      },
    });

    const normalizedMembers = members.map((member) => {
      const latestAttendance = member.user.attendances[0] ?? null;

      return {
        ...member,
        checkedInAt: latestAttendance?.scannedAt ?? null,
        user: {
          id: member.user.id,
          fullName: member.user.fullName,
          email: member.user.email,
        },
      };
    });

    return {
      eventId,
      eventTitle: event.title,
      members: normalizedMembers,
    };
  }

  async assertOtpActiveForVerification(eventId: string) {
    const event = await this.prisma.event.findUnique({
      where: { id: eventId },
      select: {
        id: true,
        deletedAt: true,
        isOtpActive: true,
      },
    });

    if (!event || event.deletedAt) {
      throw new NotFoundException('Event not found');
    }

    if (!event.isOtpActive) {
      throw new BadRequestException('Live check-in is currently inactive.');
    }
  }

  async getMyFeedbacks(userId: string, clubId: string) {
    const feedbacks = await this.prisma.feedback.findMany({
      where: {
        userId,
        event: {
          clubId,
          deletedAt: null,
        },
      },
      select: {
        eventId: true,
        rating: true,
        comment: true,
        updatedAt: true,
      },
    });

    return {
      clubId,
      feedbacks,
    };
  }

  async submitFeedback(userId: string, eventId: string, dto: CreateFeedbackDto) {
    const event = await this.prisma.event.findUnique({
      where: { id: eventId },
      select: {
        id: true,
        title: true,
        startsAt: true,
        endsAt: true,
        deletedAt: true,
      },
    });

    if (!event || event.deletedAt) {
      throw new NotFoundException('Event not found');
    }

    const endsAt = event.endsAt ?? event.startsAt;
    if (new Date() <= endsAt) {
      throw new BadRequestException('Feedback can only be submitted after the event ends');
    }

    const rsvp = await this.prisma.eventRsvp.findUnique({
      where: {
        userId_eventId: {
          userId,
          eventId,
        },
      },
      select: {
        attendanceStatus: true,
      },
    });

    if (!rsvp || rsvp.attendanceStatus !== 'PRESENT') {
      throw new ForbiddenException('Only students marked PRESENT can submit feedback');
    }

    const feedback = await this.prisma.feedback.upsert({
      where: {
        eventId_userId: {
          eventId,
          userId,
        },
      },
      update: {
        rating: dto.rating,
        comment: dto.comment.trim(),
      },
      create: {
        eventId,
        userId,
        rating: dto.rating,
        comment: dto.comment.trim(),
      },
      select: {
        id: true,
        eventId: true,
        rating: true,
        comment: true,
        updatedAt: true,
      },
    });

    return {
      message: 'Feedback submitted successfully',
      feedback,
    };
  }

  async createEvent(user: { id: string; role?: string }, dto: CreateEventDto) {
    const club = await this.prisma.club.findUnique({
      where: { id: dto.clubId },
      select: { id: true, createdById: true },
    });

    if (!club) {
      throw new NotFoundException('Club not found');
    }

    const isOwner = club.createdById === user.id;
    const isAdmin = user.role === 'ADMIN';

    if (!isOwner && !isAdmin) {
      throw new ForbiddenException('You can only create events for clubs you own or manage');
    }

    return this.prisma.event.create({
      data: {
        clubId: dto.clubId,
        title: dto.title.trim(),
        description: dto.description?.trim() || null,
        otpSecret: randomBytes(20).toString('hex'),
        isCheckInActive: false,
        isOtpActive: false,
        registrationDeadline: dto.registrationDeadline
          ? new Date(dto.registrationDeadline)
          : null,
        startsAt: new Date(dto.startsAt),
        location: dto.location?.trim() || null,
        price: dto.price ?? 0,
        currency: 'KES',
      },
      select: {
        id: true,
        clubId: true,
        title: true,
        description: true,
        isCheckInActive: true,
        isOtpActive: true,
        registrationDeadline: true,
        startsAt: true,
        endsAt: true,
        location: true,
        price: true,
        currency: true,
        createdAt: true,
      },
    });
  }

  async softDeleteEvent(user: { id: string; role?: string }, eventId: string) {
    this.ensurePatronOrAdmin(user);

    const event = await this.prisma.event.findUnique({
      where: { id: eventId },
      select: {
        id: true,
        title: true,
        deletedAt: true,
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

    const isAdmin = user.role === 'ADMIN';
    const isPatronOwner = user.role === 'PATRON' && event.club.createdById === user.id;
    if (!isAdmin && !isPatronOwner) {
      throw new ForbiddenException('Only patron/admin can delete this event');
    }

    const updated = await this.prisma.event.update({
      where: { id: event.id },
      data: {
        deletedAt: new Date(),
        isCheckInActive: false,
        isOtpActive: false,
      },
      select: {
        id: true,
        title: true,
        deletedAt: true,
      },
    });

    return {
      eventId: updated.id,
      eventTitle: updated.title,
      deletedAt: updated.deletedAt,
      message: 'Event moved to recycle bin',
    };
  }

  async listDeletedEvents(user: { id: string; role?: string }) {
    this.ensurePatronOrAdmin(user);

    const events = await this.prisma.event.findMany({
      where: {
        deletedAt: { not: null },
        ...(user.role === 'ADMIN' ? {} : { club: { createdById: user.id } }),
      },
      orderBy: { deletedAt: 'desc' },
      select: {
        id: true,
        title: true,
        startsAt: true,
        deletedAt: true,
        clubId: true,
        club: {
          select: {
            name: true,
          },
        },
      },
    });

    return {
      events,
    };
  }

  async restoreEvent(user: { id: string; role?: string }, eventId: string) {
    this.ensurePatronOrAdmin(user);

    const event = await this.prisma.event.findUnique({
      where: { id: eventId },
      select: {
        id: true,
        title: true,
        deletedAt: true,
        club: {
          select: {
            createdById: true,
          },
        },
      },
    });

    if (!event || !event.deletedAt) {
      throw new NotFoundException('Deleted event not found');
    }

    const isAdmin = user.role === 'ADMIN';
    const isPatronOwner = user.role === 'PATRON' && event.club.createdById === user.id;
    if (!isAdmin && !isPatronOwner) {
      throw new ForbiddenException('Only patron/admin can restore this event');
    }

    const restored = await this.prisma.event.update({
      where: { id: event.id },
      data: {
        deletedAt: null,
      },
      select: {
        id: true,
        title: true,
      },
    });

    return {
      eventId: restored.id,
      eventTitle: restored.title,
      message: 'Event restored from recycle bin',
    };
  }

  async exportPresentAttendanceCsv(user: { id: string; role?: string }, eventId: string) {
    const event = await this.prisma.event.findUnique({
      where: { id: eventId },
      select: {
        id: true,
        title: true,
        clubId: true,
        deletedAt: true,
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

    const isAdmin = user.role === 'ADMIN';
    const isPatronOwner = user.role === 'PATRON' && event.club.createdById === user.id;

    if (!isAdmin && !isPatronOwner) {
      throw new ForbiddenException('Only patron/admin can export attendance');
    }

    const presentMembers = await this.prisma.eventRsvp.findMany({
      where: {
        eventId,
        attendanceStatus: 'PRESENT',
      },
      orderBy: {
        updatedAt: 'desc',
      },
      select: {
        userId: true,
        user: {
          select: {
            fullName: true,
            email: true,
            role: true,
            attendances: {
              where: {
                eventId,
              },
              select: {
                scannedAt: true,
              },
              take: 1,
            },
          },
        },
      },
    });

    const userIds = presentMembers.map((member) => member.userId);
    const memberships = userIds.length === 0
      ? []
      : await this.prisma.membership.findMany({
          where: {
            clubId: event.clubId,
            userId: {
              in: userIds,
            },
          },
          select: {
            userId: true,
            clubRole: true,
          },
        });

    const roleByUserId = new Map(memberships.map((membership) => [membership.userId, membership.clubRole]));

    const rows = presentMembers.map((member) => {
      const checkedInAt = member.user.attendances[0]?.scannedAt ?? null;
      return {
        'Student Name': member.user.fullName ?? 'Unnamed Student',
        Email: member.user.email,
        'Check-in Time': checkedInAt ? checkedInAt.toISOString() : 'N/A',
        Role: roleByUserId.get(member.userId) ?? member.user.role,
      };
    });

    const parser = new Parser({
      fields: ['Student Name', 'Email', 'Check-in Time', 'Role'],
    });

    const csv = parser.parse(rows);
    const safeEventTitle = event.title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '');
    const fileName = `${safeEventTitle || 'attendance'}-${event.id}.csv`;

    return {
      csv: `\uFEFF${csv}`,
      fileName,
    };
  }

  async hardDeleteEvent(user: { id: string; role?: string }, eventId: string) {
    this.ensurePatronOrAdmin(user);

    const event = await this.prisma.event.findUnique({
      where: { id: eventId },
      select: {
        id: true,
        title: true,
        deletedAt: true,
        club: {
          select: {
            createdById: true,
          },
        },
      },
    });

    if (!event || !event.deletedAt) {
      throw new NotFoundException('Deleted event not found');
    }

    const isAdmin = user.role === 'ADMIN';
    const isPatronOwner = user.role === 'PATRON' && event.club.createdById === user.id;
    if (!isAdmin && !isPatronOwner) {
      throw new ForbiddenException('Only patron/admin can permanently delete this event');
    }

    await this.prisma.event.delete({
      where: { id: event.id },
    });

    return {
      eventId: event.id,
      eventTitle: event.title,
      message: 'Event deleted permanently',
    };
  }

  async purgeOldDeletedEvents() {
    const retentionMs = 14 * 24 * 60 * 60 * 1000;
    const cutoff = new Date(Date.now() - retentionMs);

    const result = await this.prisma.event.deleteMany({
      where: {
        deletedAt: {
          not: null,
          lt: cutoff,
        },
      },
    });

    return result;
  }

  async toggleOtp(user: { id: string; role?: string }, eventId: string) {
    const event = await this.prisma.event.findUnique({
      where: { id: eventId },
      select: {
        id: true,
        title: true,
        deletedAt: true,
        isCheckInActive: true,
        isOtpActive: true,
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

    const isAdmin = user.role === 'ADMIN';
    const isPatronOwner = user.role === 'PATRON' && event.club.createdById === user.id;

    if (!isAdmin && !isPatronOwner) {
      throw new ForbiddenException('Only patron/admin can toggle OTP broadcast');
    }

    const updated = await this.prisma.event.update({
      where: { id: event.id },
      data: {
        isCheckInActive: !event.isCheckInActive,
        isOtpActive: !event.isCheckInActive,
      },
      select: {
        id: true,
        title: true,
        isCheckInActive: true,
        isOtpActive: true,
      },
    });

    return {
      eventId: updated.id,
      eventTitle: updated.title,
      isCheckInActive: updated.isCheckInActive,
      message: updated.isCheckInActive ? 'Check-in started' : 'Check-in stopped',
    };
  }

  async setOtpStatus(user: { id: string; role?: string }, eventId: string, isCheckInActive: boolean) {
    const event = await this.prisma.event.findUnique({
      where: { id: eventId },
      select: {
        id: true,
        title: true,
        startsAt: true,
        deletedAt: true,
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

    const isAdmin = user.role === 'ADMIN';
    const isPatronOwner = user.role === 'PATRON' && event.club.createdById === user.id;

    if (!isAdmin && !isPatronOwner) {
      throw new ForbiddenException('Only patron/admin can update check-in status');
    }

    if (isCheckInActive && new Date() < event.startsAt) {
      throw new BadRequestException('Check-in cannot be activated before the event commences.');
    }

    const updated = await this.prisma.event.update({
      where: { id: event.id },
      data: {
        isCheckInActive,
        isOtpActive: isCheckInActive,
      },
      select: {
        id: true,
        title: true,
        isCheckInActive: true,
        isOtpActive: true,
      },
    });

    return {
      eventId: updated.id,
      eventTitle: updated.title,
      isCheckInActive: updated.isCheckInActive,
      message: updated.isCheckInActive ? 'Check-in started' : 'Check-in stopped',
    };
  }

  private async assertEventManager(user: { id: string; role?: string }, eventId: string) {
    const event = await this.prisma.event.findUnique({
      where: { id: eventId },
      select: {
        id: true,
        title: true,
        deletedAt: true,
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

    const isAdmin = user.role === 'ADMIN';
    const isPatronOwner = user.role === 'PATRON' && event.club.createdById === user.id;

    if (!isAdmin && !isPatronOwner) {
      throw new ForbiddenException('Only patron/admin can manage attendance attempts');
    }

    return event;
  }

  async resetAttendanceAttempt(user: { id: string; role?: string }, eventId: string, studentUserId: string) {
    await this.assertEventManager(user, eventId);

    const rsvp = await this.prisma.eventRsvp.findUnique({
      where: {
        userId_eventId: {
          userId: studentUserId,
          eventId,
        },
      },
      select: {
        attendanceStatus: true,
      },
    });

    if (!rsvp) {
      throw new NotFoundException('Student is not on the guest list');
    }

    if (rsvp.attendanceStatus !== 'FAILED') {
      throw new BadRequestException('Only failed attempts can be reset');
    }

    await this.prisma.eventRsvp.update({
      where: {
        userId_eventId: {
          userId: studentUserId,
          eventId,
        },
      },
      data: {
        attendanceStatus: 'NOT_ATTEMPTED',
      },
    });

    return {
      eventId,
      userId: studentUserId,
      attendanceStatus: 'NOT_ATTEMPTED',
      message: 'Attempt reset successfully',
    };
  }

  async markPresentOverride(user: { id: string; role?: string }, eventId: string, studentUserId: string) {
    const event = await this.assertEventManager(user, eventId);

    const rsvp = await this.prisma.eventRsvp.findUnique({
      where: {
        userId_eventId: {
          userId: studentUserId,
          eventId,
        },
      },
      select: {
        user: {
          select: {
            fullName: true,
            email: true,
          },
        },
      },
    });

    if (!rsvp) {
      throw new NotFoundException('Student is not on the guest list');
    }

    await this.prisma.eventRsvp.update({
      where: {
        userId_eventId: {
          userId: studentUserId,
          eventId,
        },
      },
      data: {
        attendanceStatus: 'PRESENT',
        paymentStatus: 'ATTENDED',
      },
    });

    const attendance = await this.prisma.attendance.upsert({
      where: {
        userId_eventId: {
          userId: studentUserId,
          eventId,
        },
      },
      update: {
        scannedAt: new Date(),
      },
      create: {
        userId: studentUserId,
        eventId,
      },
      select: {
        scannedAt: true,
      },
    });

    return {
      success: true,
      eventId,
      eventTitle: event.title,
      studentName: rsvp.user.fullName || rsvp.user.email,
      attendedAt: attendance.scannedAt.toISOString(),
      attendanceStatus: 'PRESENT',
      message: 'Student marked present',
    };
  }

  async checkIn(userId: string, eventId: string) {
    const event = await this.prisma.event.findUnique({
      where: { id: eventId },
      select: { id: true, title: true, clubId: true, deletedAt: true },
    });

    if (!event || event.deletedAt) {
      throw new NotFoundException('Event not found');
    }

    const membership = await this.prisma.membership.findUnique({
      where: { userId_clubId: { userId, clubId: event.clubId } },
      select: { id: true, status: true },
    });

    if (!membership || membership.status !== 'ACCEPTED') {
      throw new ForbiddenException('You must be an accepted member of this club to check in');
    }

    const existingAttendance = await this.prisma.attendance.findUnique({
      where: { userId_eventId: { userId, eventId } },
      select: { id: true },
    });

    if (existingAttendance) {
      throw new BadRequestException('You have already checked in to this event');
    }

    await this.prisma.attendance.create({
      data: {
        userId,
        eventId,
      },
    });

    return {
      message: `Checked in to ${event.title}`,
      eventId,
      scannedAt: new Date().toISOString(),
    };
  }

  async registerEvent(userId: string, eventId: string) {
    const event = await this.prisma.event.findUnique({
      where: { id: eventId },
      select: {
        id: true,
        title: true,
        deletedAt: true,
        price: true,
        currency: true,
        registrationDeadline: true,
      },
    });

    if (!event || event.deletedAt) {
      throw new NotFoundException('Event not found');
    }

    if (event.registrationDeadline && new Date() > event.registrationDeadline) {
      throw new ForbiddenException('Registration Closed');
    }

    const isFreeEvent = Number(event.price) === 0;

    if (isFreeEvent) {
      const rsvp = await this.prisma.eventRsvp.upsert({
        where: { userId_eventId: { userId, eventId } },
        update: {
          paymentStatus: 'COMPLETED',
          amount: 0,
        },
        create: {
          userId,
          eventId,
          paymentStatus: 'COMPLETED',
          amount: 0,
          currency: event.currency,
        },
      });

      return {
        message: `Success! You are registered for ${event.title}`,
        eventId,
        rsvpId: rsvp.id,
        paymentStatus: 'COMPLETED',
      };
    }

    const existingRsvp = await this.prisma.eventRsvp.findUnique({
      where: { userId_eventId: { userId, eventId } },
      select: { id: true, paymentStatus: true },
    });

    const hasConfirmedPayment =
      existingRsvp?.paymentStatus === 'PAID' ||
      existingRsvp?.paymentStatus === 'COMPLETED' ||
      existingRsvp?.paymentStatus === 'ATTENDED';

    if (hasConfirmedPayment) {
      return {
        message: `Success! You are registered for ${event.title}`,
        eventId,
        rsvpId: existingRsvp?.id,
        paymentStatus: existingRsvp?.paymentStatus,
      };
    }

    const pendingRsvp = await this.prisma.eventRsvp.upsert({
      where: { userId_eventId: { userId, eventId } },
      update: {
        paymentStatus: 'PENDING_VERIFICATION',
        amount: event.price,
        currency: event.currency,
      },
      create: {
        userId,
        eventId,
        paymentStatus: 'PENDING_VERIFICATION',
        amount: event.price,
        currency: event.currency,
      },
      select: {
        id: true,
        paymentStatus: true,
      },
    });

    return {
      message: 'Registration submitted. Awaiting manual payment verification.',
      eventId,
      rsvpId: pendingRsvp.id,
      paymentStatus: pendingRsvp.paymentStatus,
    };
  }

  async requestPaymentVerification(userId: string, eventId: string, referenceCode?: string) {
    try {
      const event = await this.prisma.event.findUnique({
        where: { id: eventId },
        select: {
          id: true,
          title: true,
          deletedAt: true,
          price: true,
          currency: true,
          registrationDeadline: true,
        },
      });

      if (!event || event.deletedAt) {
        throw new NotFoundException('Event not found');
      }

      if (event.registrationDeadline && new Date() > event.registrationDeadline) {
        throw new ForbiddenException('Registration Closed');
      }

      if (Number(event.price) === 0) {
        throw new BadRequestException('This event is free. Use normal booking instead.');
      }

      const sanitizedReferenceCode = referenceCode?.trim() || null;
      const existingRsvp = await this.prisma.eventRsvp.findUnique({
        where: { userId_eventId: { userId, eventId } },
        select: { id: true },
      });

      const rsvp = existingRsvp
        ? await this.prisma.eventRsvp.update({
            where: { id: existingRsvp.id },
            data: {
              paymentStatus: 'PENDING_VERIFICATION',
              amount: event.price,
              currency: event.currency,
              referenceCode: sanitizedReferenceCode,
            },
            select: {
              id: true,
              paymentStatus: true,
            },
          })
        : await this.prisma.eventRsvp.create({
            data: {
              userId,
              eventId,
              paymentStatus: 'PENDING_VERIFICATION',
              amount: event.price,
              currency: event.currency,
              referenceCode: sanitizedReferenceCode,
            },
            select: {
              id: true,
              paymentStatus: true,
            },
          });

      return {
        message: 'Request sent! Please show your payment proof to the Treasurer.',
        eventId,
        rsvpId: rsvp.id,
        paymentStatus: rsvp.paymentStatus,
      };
    } catch (error) {
      console.error('requestPaymentVerification failed', error);
      if (error instanceof HttpException) {
        throw error;
      }
      throw new InternalServerErrorException('Failed to submit verification request');
    }
  }

  async attend(eventId: string, dto: AttendDto) {
    const event = await this.prisma.event.findUnique({
      where: { id: eventId },
      select: { id: true, title: true, deletedAt: true },
    });

    if (!event || event.deletedAt) {
      throw new NotFoundException('Event not found');
    }

    const user = await this.prisma.user.findUnique({
      where: { id: dto.userId },
      select: { id: true, fullName: true, email: true },
    });

    if (!user) {
      throw new NotFoundException('User not found');
    }

    const rsvp = await this.prisma.eventRsvp.findUnique({
      where: { userId_eventId: { userId: dto.userId, eventId } },
      select: { id: true, paymentStatus: true },
    });

    if (!rsvp) {
      throw new BadRequestException('User is not on the guest list for this event');
    }

    const existingAttendance = await this.prisma.attendance.findUnique({
      where: { userId_eventId: { userId: dto.userId, eventId } },
      select: { id: true, scannedAt: true },
    });

    if (existingAttendance) {
      return {
        success: true,
        message: 'Already checked in',
        userName: user.fullName || user.email,
        userEmail: user.email,
        scannedAt: existingAttendance.scannedAt.toISOString(),
        alreadyScanned: true,
      };
    }

    const attendance = await this.prisma.attendance.create({
      data: {
        userId: dto.userId,
        eventId,
      },
      select: {
        id: true,
        scannedAt: true,
      },
    });

    return {
      success: true,
      message: `${user.fullName || user.email} checked in`,
      userName: user.fullName || user.email,
      userEmail: user.email,
      scannedAt: attendance.scannedAt.toISOString(),
      alreadyScanned: false,
    };
  }
}
