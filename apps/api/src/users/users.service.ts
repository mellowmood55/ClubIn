import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class UsersService {
  constructor(private readonly prisma: PrismaService) {}

  async getAttendanceHistory(userId: string) {
    const rows = await this.prisma.eventRsvp.findMany({
      where: {
        userId,
        attendanceStatus: 'PRESENT',
      },
      orderBy: {
        updatedAt: 'desc',
      },
      select: {
        eventId: true,
        attendanceStatus: true,
        updatedAt: true,
        event: {
          select: {
            title: true,
            startsAt: true,
            club: {
              select: {
                id: true,
                name: true,
              },
            },
          },
        },
      },
    });

    return {
      history: rows.map((row) => ({
        eventId: row.eventId,
        eventTitle: row.event.title,
        eventDate: row.event.startsAt.toISOString(),
        clubId: row.event.club.id,
        clubName: row.event.club.name,
        attendanceStatus: row.attendanceStatus,
        recordedAt: row.updatedAt.toISOString(),
      })),
    };
  }

  async getInnovationPoints(userId: string) {
    const memberships = await this.prisma.membership.findMany({
      where: {
        userId,
        status: 'ACCEPTED',
      },
      select: {
        clubId: true,
        points: true,
        club: {
          select: {
            id: true,
            name: true,
            pointsTerm: true,
          },
        },
      },
      orderBy: { points: 'desc' },
    });

    const totalPoints = memberships.reduce((sum, m) => sum + (m.points || 0), 0);
    const pointsTerm = memberships[0]?.club.pointsTerm || 'Points';

    return {
      totalPoints,
      pointsTerm,
      clubBreakdown: memberships.map((m) => ({
        clubId: m.clubId,
        clubName: m.club.name,
        points: m.points,
        pointsTerm: m.club.pointsTerm,
      })),
    };
  }
}
