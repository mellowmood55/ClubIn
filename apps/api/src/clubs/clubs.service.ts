import { ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { ClubMemberRole, MembershipStatus, PaymentStatus } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { CreateAnnouncementDto } from './dto/create-announcement.dto';
import { CreateClubDto } from './dto/create-club.dto';
import { CreateExpenseDto } from './dto/create-expense.dto';
import { CreateResourceDto } from './dto/create-resource.dto';
import { UpdateClubBrandingDto } from './dto/update-club-branding.dto';

@Injectable()
export class ClubsService {
  constructor(private readonly prisma: PrismaService) {}

  private async getClubAccessContext(user: { id: string; role?: string }, clubId: string) {
    const club = await this.prisma.club.findUnique({
      where: { id: clubId },
      select: {
        id: true,
        name: true,
        createdById: true,
      },
    });

    if (!club) {
      throw new NotFoundException('Club not found');
    }

    const membership = await this.prisma.membership.findUnique({
      where: {
        userId_clubId: {
          userId: user.id,
          clubId,
        },
      },
      select: {
        status: true,
        clubRole: true,
      },
    });

    return {
      club,
      membership,
      isOwner: club.createdById === user.id,
      isAdmin: user.role === 'ADMIN',
      isPatron: user.role === 'PATRON',
    };
  }

  private assertFinancialAccess(context: {
    isOwner: boolean;
    isAdmin: boolean;
    isPatron: boolean;
    membership: { status: MembershipStatus; clubRole: ClubMemberRole } | null;
  }) {
    if (context.isOwner || context.isAdmin || context.isPatron) {
      return;
    }

    const memberRole = context.membership?.clubRole;
    const isAccepted = context.membership?.status === MembershipStatus.ACCEPTED;

    if (isAccepted && (memberRole === 'CHAIRPERSON' || memberRole === 'TREASURER')) {
      return;
    }

    throw new ForbiddenException('Only chairperson/treasurer/patron can view treasury analytics');
  }

  private assertInsightsAccess(context: {
    isOwner: boolean;
    isAdmin: boolean;
    isPatron: boolean;
    membership: { status: MembershipStatus; clubRole: ClubMemberRole } | null;
  }) {
    if (context.isOwner || context.isAdmin || context.isPatron) {
      return;
    }

    const memberRole = context.membership?.clubRole;
    const isAccepted = context.membership?.status === MembershipStatus.ACCEPTED;
    if (isAccepted && (memberRole === 'CHAIRPERSON' || memberRole === 'SECRETARY' || memberRole === 'TREASURER')) {
      return;
    }

    throw new ForbiddenException('Only club leadership can view feedback insights');
  }

  private assertAnnouncementAccess(context: {
    isAdmin: boolean;
    membership: { status: MembershipStatus; clubRole: ClubMemberRole } | null;
  }) {
    if (context.isAdmin) {
      return;
    }

    const memberRole = context.membership?.clubRole;
    const isAccepted = context.membership?.status === MembershipStatus.ACCEPTED;
    if (isAccepted && (memberRole === 'SECRETARY' || memberRole === 'CHAIRPERSON')) {
      return;
    }

    throw new ForbiddenException('Only secretaries and chairpersons can post announcements');
  }

  private assertResourceCreateAccess(context: {
    isAdmin: boolean;
    membership: { status: MembershipStatus; clubRole: ClubMemberRole } | null;
  }) {
    if (context.isAdmin) {
      return;
    }

    const memberRole = context.membership?.clubRole;
    const isAccepted = context.membership?.status === MembershipStatus.ACCEPTED;
    if (
      isAccepted &&
      (memberRole === 'CHAIRPERSON' ||
        memberRole === 'VICE_CHAIR' ||
        memberRole === 'SECRETARY' ||
        memberRole === 'TREASURER')
    ) {
      return;
    }

    throw new ForbiddenException('Only club leadership can add resources');
  }

  private assertClubMemberAccess(context: {
    isOwner: boolean;
    isAdmin: boolean;
    isPatron: boolean;
    membership: { status: MembershipStatus; clubRole: ClubMemberRole } | null;
  }) {
    if (context.isOwner || context.isAdmin || context.isPatron) {
      return;
    }

    if (context.membership?.status === MembershipStatus.ACCEPTED) {
      return;
    }

    throw new ForbiddenException('Only club members can access resources');
  }

  private slugify(value: string) {
    return value
      .toLowerCase()
      .trim()
      .replace(/[^a-z0-9\s-]/g, '')
      .replace(/\s+/g, '-')
      .replace(/-+/g, '-')
      .slice(0, 60);
  }

  private async buildUniqueSlug(name: string) {
    const baseSlug = this.slugify(name) || `club-${Date.now()}`;
    let candidateSlug = baseSlug;
    let suffix = 1;

    while (await this.prisma.club.findUnique({ where: { slug: candidateSlug }, select: { id: true } })) {
      candidateSlug = `${baseSlug}-${suffix}`;
      suffix += 1;
    }

    return candidateSlug;
  }

  listClubs(currentUserId: string | null = null) {
    if (!currentUserId) {
      return this.prisma.club.findMany({
        orderBy: { createdAt: 'desc' },
        select: {
          id: true,
          slug: true,
          name: true,
          description: true,
          category: true,
          requirements: true,
          createdAt: true,
          createdById: true,
          createdBy: {
            select: {
              id: true,
              fullName: true,
              email: true,
            },
          },
        },
      }).then((clubs) => clubs.map((club) => ({
        ...club,
        currentUserMembership: null,
      })));
    }

    return this.prisma.club.findMany({
      orderBy: { createdAt: 'desc' },
      select: {
        id: true,
        slug: true,
        name: true,
        description: true,
        category: true,
        requirements: true,
        createdAt: true,
        createdById: true,
        createdBy: {
          select: {
            id: true,
            fullName: true,
            email: true,
          },
        },
        memberships: {
          where: {
            userId: currentUserId,
          },
          select: {
            id: true,
            status: true,
            clubRole: true,
          },
          take: 1,
        },
      },
    }).then((clubs) => clubs.map((club) => ({
      id: club.id,
      slug: club.slug,
      name: club.name,
      description: club.description,
      category: club.category,
      requirements: club.requirements,
      createdAt: club.createdAt,
      createdById: club.createdById,
      createdBy: club.createdBy,
      currentUserMembership: club.memberships[0] ?? null,
    })));
  }

  async getClubById(id: string, userId: string | null = null) {
    const club = await this.prisma.club.findUnique({
      where: { id },
      select: {
        id: true,
        slug: true,
        name: true,
        description: true,
        category: true,
        requirements: true,
        leaderboardLabel: true,
        memberTerm: true,
        pointsTerm: true,
        secretaryRoleDescription: true,
        treasurerRoleDescription: true,
        createdAt: true,
        createdById: true,
        createdBy: {
          select: {
            id: true,
            fullName: true,
            email: true,
          },
        },
        events: {
          where: {
            deletedAt: null,
          },
          orderBy: { startsAt: 'asc' },
          select: {
            id: true,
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
        },
        memberships: {
          select: {
            id: true,
            userId: true,
            status: true,
            clubRole: true,
          },
        },
      },
    });

    if (!club) {
      throw new NotFoundException('Club not found');
    }

    return club;
  }

  async createClub(userId: string, dto: CreateClubDto) {
    const slug = await this.buildUniqueSlug(dto.name);
    const trimmedName = dto.name.trim();
    const computedLeaderboardLabel =
      dto.leaderboardLabel?.trim() || `Top ${trimmedName} Participants`;

    return this.prisma.club.create({
      data: {
        slug,
        name: trimmedName,
        description: dto.description?.trim() || null,
        category: dto.category,
        requirements: dto.requirements?.trim() || null,
        leaderboardLabel: computedLeaderboardLabel,
        memberTerm: dto.memberTerm?.trim() || 'Member',
        pointsTerm: dto.pointsTerm?.trim() || 'Points',
        secretaryRoleDescription: dto.secretaryRoleDescription?.trim() || null,
        treasurerRoleDescription: dto.treasurerRoleDescription?.trim() || null,
        createdById: userId,
      },
      select: {
        id: true,
        slug: true,
        name: true,
        description: true,
        category: true,
        requirements: true,
        leaderboardLabel: true,
        memberTerm: true,
        pointsTerm: true,
        secretaryRoleDescription: true,
        treasurerRoleDescription: true,
        createdAt: true,
        createdById: true,
      },
    });
  }

  async createAnnouncement(
    user: { id: string; role?: string },
    clubId: string,
    dto: CreateAnnouncementDto,
  ) {
    const context = await this.getClubAccessContext(user, clubId);
    this.assertAnnouncementAccess(context);

    const announcement = await this.prisma.announcement.create({
      data: {
        clubId,
        authorId: user.id,
        title: dto.title.trim(),
        content: dto.content.trim(),
      },
      select: {
        id: true,
        title: true,
        content: true,
        createdAt: true,
        clubId: true,
        authorId: true,
        author: {
          select: {
            id: true,
            fullName: true,
          },
        },
      },
    });

    // Create notifications for all club members
    await this.createClubNotification(clubId, `New announcement: "${dto.title.trim()}"`, 'ANNOUNCEMENT');

    return announcement;
  }

  async getClubAnnouncements(clubId: string) {
    const club = await this.prisma.club.findUnique({
      where: { id: clubId },
      select: { id: true },
    });

    if (!club) {
      throw new NotFoundException('Club not found');
    }

    return this.prisma.announcement.findMany({
      where: { clubId },
      orderBy: { createdAt: 'desc' },
      select: {
        id: true,
        title: true,
        content: true,
        createdAt: true,
        clubId: true,
        authorId: true,
        author: {
          select: {
            id: true,
            fullName: true,
          },
        },
      },
    });
  }

  async createResource(
    user: { id: string; role?: string },
    clubId: string,
    dto: CreateResourceDto,
  ) {
    const context = await this.getClubAccessContext(user, clubId);
    this.assertResourceCreateAccess(context);

    if (dto.eventId) {
      const event = await this.prisma.event.findFirst({
        where: {
          id: dto.eventId,
          clubId,
          deletedAt: null,
        },
        select: {
          id: true,
        },
      });

      if (!event) {
        throw new NotFoundException('Event not found for this club');
      }
    }

    const resource = await this.prisma.resource.create({
      data: {
        title: dto.title.trim(),
        url: dto.url.trim(),
        category: dto.category.trim(),
        eventId: dto.eventId ?? null,
        clubId,
      },
      select: {
        id: true,
        title: true,
        url: true,
        category: true,
        eventId: true,
        clubId: true,
        createdAt: true,
        event: {
          select: {
            id: true,
            title: true,
          },
        },
      },
    });

    // Create notifications for all club members
    await this.createClubNotification(clubId, `New resource: "${dto.title.trim()}"`, 'RESOURCE');

    return resource;
  }

  async getClubResources(user: { id: string; role?: string }, clubId: string) {
    const context = await this.getClubAccessContext(user, clubId);
    this.assertClubMemberAccess(context);

    return this.prisma.resource.findMany({
      where: { clubId },
      orderBy: { createdAt: 'desc' },
      select: {
        id: true,
        title: true,
        url: true,
        category: true,
        eventId: true,
        clubId: true,
        createdAt: true,
        event: {
          select: {
            id: true,
            title: true,
          },
        },
      },
    });
  }

  private async createClubNotification(
    clubId: string,
    message: string,
    type: string,
  ) {
    // Get all active members of the club
    const members = await this.prisma.membership.findMany({
      where: {
        clubId,
        status: MembershipStatus.ACCEPTED,
      },
      select: {
        userId: true,
      },
    });

    if (members.length === 0) {
      return;
    }

    // Create a notification for each member
    await this.prisma.notification.createMany({
      data: members.map((member) => ({
        userId: member.userId,
        clubId,
        message,
        type,
        isRead: false,
      })),
    });
  }

  async getMyNotifications(userId: string) {
    const unreadCount = await this.prisma.notification.count({
      where: {
        userId,
        isRead: false,
      },
    });

    const notifications = await this.prisma.notification.findMany({
      where: {
        userId,
      },
      orderBy: { createdAt: 'desc' },
      take: 5,
      select: {
        id: true,
        message: true,
        isRead: true,
        type: true,
        createdAt: true,
        clubId: true,
        club: {
          select: {
            id: true,
            name: true,
          },
        },
      },
    });

    return {
      unreadCount,
      notifications,
    };
  }

  async markNotificationAsRead(userId: string, notificationId: string) {
    const notification = await this.prisma.notification.findUnique({
      where: { id: notificationId },
    });

    if (!notification || notification.userId !== userId) {
      throw new ForbiddenException('Notification not found or does not belong to user');
    }

    return this.prisma.notification.update({
      where: { id: notificationId },
      data: { isRead: true },
      select: {
        id: true,
        message: true,
        isRead: true,
        type: true,
        createdAt: true,
        clubId: true,
      },
    });
  }

  async updateClubBranding(user: { id: string; role?: string }, clubId: string, dto: UpdateClubBrandingDto) {
    const club = await this.prisma.club.findUnique({
      where: { id: clubId },
      select: {
        id: true,
        name: true,
        createdById: true,
      },
    });

    if (!club) {
      throw new NotFoundException('Club not found');
    }

    const isOwner = club.createdById === user.id;
    const isAdmin = user.role === 'ADMIN';

    if (!isOwner && !isAdmin) {
      throw new ForbiddenException('Only the club creator or admin can update club branding');
    }

    const leaderboardLabelInput = dto.leaderboardLabel?.trim() ?? '';
    const memberTermInput = dto.memberTerm?.trim() ?? '';
    const pointsTermInput = dto.pointsTerm?.trim() ?? '';

    const updatePayload = {
      leaderboardLabel: leaderboardLabelInput || `Top ${club.name} Participants`,
      memberTerm: memberTermInput || 'Member',
      pointsTerm: pointsTermInput || 'Points',
      secretaryRoleDescription: dto.secretaryRoleDescription?.trim() || null,
      treasurerRoleDescription: dto.treasurerRoleDescription?.trim() || null,
    };

    return this.prisma.club.update({
      where: { id: clubId },
      data: updatePayload,
      select: {
        id: true,
        name: true,
        leaderboardLabel: true,
        memberTerm: true,
        pointsTerm: true,
        secretaryRoleDescription: true,
        treasurerRoleDescription: true,
        updatedAt: true,
      },
    });
  }

  async createClubExpense(user: { id: string; role?: string }, clubId: string, dto: CreateExpenseDto) {
    const context = await this.getClubAccessContext(user, clubId);
    this.assertFinancialAccess(context);

    return this.prisma.expense.create({
      data: {
        clubId,
        description: dto.description.trim(),
        amount: Number(dto.amount),
      },
      select: {
        id: true,
        description: true,
        amount: true,
        date: true,
        clubId: true,
      },
    });
  }

  async getClubExpenses(user: { id: string; role?: string }, clubId: string) {
    const context = await this.getClubAccessContext(user, clubId);
    this.assertFinancialAccess(context);

    return this.prisma.expense.findMany({
      where: { clubId },
      orderBy: { date: 'desc' },
      select: {
        id: true,
        description: true,
        amount: true,
        date: true,
      },
    });
  }

  async getClubFinancials(user: { id: string; role?: string }, clubId: string) {
    const context = await this.getClubAccessContext(user, clubId);
    this.assertFinancialAccess(context);

    const successfulStatuses: PaymentStatus[] = ['PAID', 'COMPLETED', 'ATTENDED'];

    const [analyticsRsvps, successfulRsvps, pendingVerificationRsvps, revenueGroups, recentConfirmedRsvps, events, expenses] = await Promise.all([
      this.prisma.eventRsvp.findMany({
        where: {
          event: {
            clubId,
            deletedAt: null,
          },
          paymentStatus: {
            in: ['PAID', 'PENDING_VERIFICATION'],
          },
        },
        select: {
          paymentStatus: true,
          event: {
            select: {
              id: true,
              title: true,
              price: true,
            },
          },
        },
      }),
      this.prisma.eventRsvp.findMany({
        where: {
          event: {
            clubId,
            deletedAt: null,
          },
          paymentStatus: {
            in: successfulStatuses,
          },
        },
        select: {
          event: {
            select: {
              price: true,
            },
          },
          amount: true,
          updatedAt: true,
        },
        orderBy: {
          updatedAt: 'asc',
        },
      }),
      this.prisma.eventRsvp.findMany({
        where: {
          event: {
            clubId,
            deletedAt: null,
          },
          paymentStatus: 'PENDING_VERIFICATION',
        },
        orderBy: {
          createdAt: 'asc',
        },
        select: {
          id: true,
          amount: true,
          currency: true,
          createdAt: true,
          user: {
            select: {
              id: true,
              fullName: true,
              email: true,
            },
          },
          event: {
            select: {
              id: true,
              title: true,
            },
          },
        },
      }),
      this.prisma.eventRsvp.groupBy({
        by: ['eventId'],
        where: {
          event: {
            clubId,
            deletedAt: null,
          },
          paymentStatus: {
            in: successfulStatuses,
          },
        },
        _sum: {
          amount: true,
        },
      }),
      this.prisma.eventRsvp.findMany({
        where: {
          event: {
            clubId,
            deletedAt: null,
          },
          paymentStatus: {
            in: successfulStatuses,
          },
        },
        orderBy: {
          updatedAt: 'desc',
        },
        take: 5,
        select: {
          id: true,
          amount: true,
          currency: true,
          updatedAt: true,
          user: {
            select: {
              fullName: true,
              email: true,
            },
          },
          event: {
            select: {
              id: true,
              title: true,
            },
          },
        },
      }),
      this.prisma.event.findMany({
        where: {
          clubId,
          deletedAt: null,
        },
        select: {
          id: true,
          title: true,
        },
      }),
      this.prisma.expense.findMany({
        where: { clubId },
        select: {
          amount: true,
        },
      }),
    ]);

    const totalRevenue = analyticsRsvps
      .filter((rsvp) => rsvp.paymentStatus === 'PAID')
      .reduce((sum, rsvp) => sum + Number(rsvp.event.price || 0), 0);

    const pendingRevenue = analyticsRsvps
      .filter((rsvp) => rsvp.paymentStatus === 'PENDING_VERIFICATION')
      .reduce((sum, rsvp) => sum + Number(rsvp.event.price || 0), 0);

    const totalExpenses = expenses.reduce((sum, expense) => sum + Number(expense.amount || 0), 0);
    const netBalance = totalRevenue - totalExpenses;

    const eventNameById = new Map(events.map((event) => [event.id, event.title]));
    const revenueByEvent = revenueGroups
      .map((group) => ({
        eventId: group.eventId,
        eventTitle: eventNameById.get(group.eventId) ?? 'Untitled Event',
        revenue: Number(group._sum?.amount ?? 0),
      }))
      .sort((a, b) => b.revenue - a.revenue);

    const paidRevenueByEvent = analyticsRsvps
      .filter((rsvp) => rsvp.paymentStatus === 'PAID')
      .reduce((acc, rsvp) => {
        const key = rsvp.event.title;
        acc.set(key, (acc.get(key) ?? 0) + Number(rsvp.event.price || 0));
        return acc;
      }, new Map<string, number>());

    const topEvent =
      paidRevenueByEvent.size > 0
        ? Array.from(paidRevenueByEvent.entries()).sort((a, b) => b[1] - a[1])[0][0]
        : 'N/A';

    const cumulativeByDay = new Map<string, number>();
    let runningTotal = 0;
    for (const entry of successfulRsvps) {
      runningTotal += Number(entry.amount);
      const day = entry.updatedAt.toISOString().slice(0, 10);
      cumulativeByDay.set(day, runningTotal);
    }

    const growth = Array.from(cumulativeByDay.entries()).map(([date, revenue]) => ({
      date,
      revenue,
    }));

    const pendingVerificationRows = pendingVerificationRsvps ?? [];
    const pendingVerifications = pendingVerificationRows.map((rsvp) => ({
      rsvpId: rsvp.id,
      eventId: rsvp.event.id,
      eventTitle: rsvp.event.title,
      studentId: rsvp.user.id,
      studentName: rsvp.user.fullName || rsvp.user.email,
      studentEmail: rsvp.user.email,
      amount: Number(rsvp.amount),
      currency: rsvp.currency,
      requestedAt: rsvp.createdAt,
    }));

    const recentCollections = recentConfirmedRsvps.map((rsvp) => ({
      rsvpId: rsvp.id,
      eventTitle: rsvp.event.title,
      studentName: rsvp.user.fullName || rsvp.user.email,
      amount: Number(rsvp.amount),
      currency: rsvp.currency,
      confirmedAt: rsvp.updatedAt,
    }));

    if (successfulRsvps.length === 0 && pendingVerificationRows.length === 0 && expenses.length === 0) {
      return {
        clubId,
        pending: [],
        payments: [],
        total: 0,
        totalRevenue: 0,
        pendingRevenue: 0,
        totalExpenses: 0,
        netBalance: 0,
        pendingPayments: 0,
        pendingVerifications: [],
        revenueByEvent: [],
        growth: [],
        topEvent: 'N/A',
        recentCollections: [],
      };
    }

    return {
      clubId,
      pending: pendingVerifications,
      payments: pendingVerifications,
      total: totalRevenue,
      totalRevenue,
      pendingRevenue,
      totalExpenses,
      netBalance,
      pendingPayments: pendingRevenue,
      pendingVerifications,
      revenueByEvent,
      topEvent,
      recentCollections,
      growth,
    };
  }

  async getTreasuryNotifications(user: { id: string; role?: string }, clubId: string) {
    const context = await this.getClubAccessContext(user, clubId);
    this.assertFinancialAccess(context);

    const pendingRequests = (await this.prisma.eventRsvp.findMany({
      where: {
        paymentStatus: 'PENDING_VERIFICATION',
        event: {
          clubId,
          deletedAt: null,
        },
      },
      orderBy: {
        createdAt: 'desc',
      },
      select: {
        id: true,
        createdAt: true,
        user: {
          select: {
            fullName: true,
            email: true,
          },
        },
      },
    })) ?? [];

    return {
      clubId,
      pendingCount: pendingRequests.length,
      requests: pendingRequests.map((request) => ({
        id: request.id,
        requestedAt: request.createdAt,
        studentName: request.user.fullName || request.user.email,
      })),
    };
  }

  async verifyFinancePayment(user: { id: string; role?: string }, clubId: string, rsvpId: string) {
    const context = await this.getClubAccessContext(user, clubId);
    this.assertFinancialAccess(context);

    const rsvp = await this.prisma.eventRsvp.findUnique({
      where: { id: rsvpId },
      select: {
        id: true,
        paymentStatus: true,
        eventId: true,
        event: {
          select: {
            clubId: true,
            title: true,
          },
        },
        user: {
          select: {
            fullName: true,
            email: true,
          },
        },
      },
    });

    if (!rsvp || rsvp.event.clubId !== clubId) {
      throw new NotFoundException('RSVP not found for this club');
    }

    if (rsvp.paymentStatus !== 'PENDING_VERIFICATION') {
      throw new ForbiddenException('Only pending verification RSVPs can be confirmed');
    }

    const updated = await this.prisma.eventRsvp.update({
      where: { id: rsvp.id },
      data: {
        paymentStatus: 'PAID',
      },
      select: {
        id: true,
        eventId: true,
        paymentStatus: true,
        updatedAt: true,
      },
    });

    return {
      message: 'Payment verified successfully',
      rsvpId: updated.id,
      eventId: updated.eventId,
      paymentStatus: updated.paymentStatus,
      verifiedAt: updated.updatedAt,
      eventTitle: rsvp.event.title,
      studentName: rsvp.user.fullName || rsvp.user.email,
    };
  }

  async getFeedbackInsights(user: { id: string; role?: string }, clubId: string) {
    const context = await this.getClubAccessContext(user, clubId);
    this.assertInsightsAccess(context);

    const now = new Date();
    const events = await this.prisma.event.findMany({
      where: {
        clubId,
        deletedAt: null,
        OR: [
          {
            endsAt: {
              lt: now,
            },
          },
          {
            endsAt: null,
            startsAt: {
              lt: now,
            },
          },
        ],
      },
      orderBy: {
        startsAt: 'desc',
      },
      select: {
        id: true,
        title: true,
        startsAt: true,
        endsAt: true,
        feedbacks: {
          select: {
            rating: true,
          },
        },
      },
    });

    const insights = events.map((event) => {
      const count = event.feedbacks.length;
      const total = event.feedbacks.reduce((sum, feedback) => sum + feedback.rating, 0);
      const averageRating = count === 0 ? 0 : Number((total / count).toFixed(2));

      return {
        eventId: event.id,
        eventTitle: event.title,
        startsAt: event.startsAt,
        endsAt: event.endsAt,
        averageRating,
        responses: count,
      };
    });

    return {
      clubId,
      insights,
    };
  }

  async getClubLeaderboard(clubId: string) {
    const club = await this.prisma.club.findUnique({
      where: { id: clubId },
      select: {
        id: true,
        name: true,
        leaderboardLabel: true,
        memberTerm: true,
        pointsTerm: true,
      },
    });

    if (!club) {
      throw new NotFoundException('Club not found');
    }

    const leaderboard = await this.prisma.membership.findMany({
      where: {
        clubId,
        status: 'ACCEPTED',
      },
      orderBy: { points: 'desc' },
      take: 10,
      select: {
        id: true,
        points: true,
        user: {
          select: {
            id: true,
            fullName: true,
            email: true,
            image: true,
          },
        },
      },
    });

    return {
      clubId,
      clubName: club.name,
      leaderboardLabel: club.leaderboardLabel,
      memberTerm: club.memberTerm,
      pointsTerm: club.pointsTerm,
      leaderboard: leaderboard.map((member, index) => ({
        rank: index + 1,
        points: member.points,
        userId: member.user.id,
        userName: member.user.fullName || member.user.email,
        userImage: member.user.image,
      })),
    };
  }
}
