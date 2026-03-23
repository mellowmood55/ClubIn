import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { ClubMemberRole, MembershipStatus } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class MembershipsService {
  constructor(private readonly prisma: PrismaService) {}

  async joinClub(userId: string, clubId: string) {
    const club = await this.prisma.club.findUnique({
      where: { id: clubId },
      select: { id: true, createdById: true },
    });
    if (!club) throw new NotFoundException('Club not found');

    if (club.createdById === userId) {
      throw new BadRequestException('You cannot join a club you created');
    }

    const existing = await this.prisma.membership.findUnique({
      where: { userId_clubId: { userId, clubId } },
      select: { id: true, status: true },
    });

    if (existing) {
      throw new BadRequestException(
        `You already have a ${existing.status.toLowerCase()} request for this club`,
      );
    }

    return this.prisma.membership.create({
      data: { userId, clubId },
      select: { id: true, status: true, role: true, createdAt: true },
    });
  }

  getMyMemberships(userId: string) {
    return this.prisma.membership.findMany({
      where: { userId },
      select: { id: true, clubId: true, role: true, clubRole: true, status: true },
    });
  }

  async getClubRequests(requesterId: string, clubId: string) {
    const club = await this.prisma.club.findUnique({
      where: { id: clubId },
      select: { id: true, name: true, slug: true, createdById: true },
    });
    if (!club) throw new NotFoundException('Club not found');
    if (club.createdById !== requesterId) {
      throw new ForbiddenException('Only the club creator can view membership requests');
    }

    return {
      club: { id: club.id, name: club.name, slug: club.slug },
      requests: await this.prisma.membership.findMany({
        where: { clubId, status: MembershipStatus.PENDING },
        orderBy: { createdAt: 'asc' },
        select: {
          id: true,
          status: true,
          role: true,
          createdAt: true,
          user: { select: { id: true, fullName: true, email: true } },
        },
      }),
    };
  }

  async updateMembershipStatus(requesterId: string, membershipId: string, status: MembershipStatus) {
    const membership = await this.prisma.membership.findUnique({
      where: { id: membershipId },
      select: {
        id: true,
        status: true,
        club: { select: { createdById: true } },
      },
    });
    if (!membership) throw new NotFoundException('Membership request not found');

    if (membership.club.createdById !== requesterId) {
      throw new ForbiddenException('Only the club creator can manage membership requests');
    }

    if (membership.status !== MembershipStatus.PENDING) {
      throw new BadRequestException('Only PENDING requests can be updated');
    }

    return this.prisma.membership.update({
      where: { id: membershipId },
      data: { status },
      select: { id: true, status: true, role: true, updatedAt: true },
    });
  }

  async getClubMembers(requesterId: string, requesterGlobalRole: string | null, clubId: string) {
    return this.findAllByClub(requesterId, requesterGlobalRole, clubId);
  }

  async findAllByClub(requesterId: string, requesterGlobalRole: string | null, clubId: string) {
    const club = await this.prisma.club.findUnique({
      where: { id: clubId },
      select: { id: true, name: true, createdById: true },
    });

    if (!club) {
      throw new NotFoundException('Club not found');
    }

    const isOwner = club.createdById === requesterId;
    const isGlobalAdmin = requesterGlobalRole === 'ADMIN';
    const membership = await this.prisma.membership.findUnique({
      where: {
        userId_clubId: {
          userId: requesterId,
          clubId,
        },
      },
      select: {
        status: true,
        clubRole: true,
      },
    });

    const canViewAsOfficer =
      membership?.status === MembershipStatus.ACCEPTED &&
      (membership.clubRole === 'SECRETARY' ||
        membership.clubRole === 'TREASURER' ||
        membership.clubRole === 'CHAIRPERSON');

    if (!isOwner && !isGlobalAdmin && !canViewAsOfficer) {
      throw new ForbiddenException('Only club leadership can view members');
    }

    return {
      club,
      memberships: await this.prisma.membership.findMany({
        where: {
          clubId,
          status: {
            in: [MembershipStatus.ACCEPTED, MembershipStatus.PENDING],
          },
        },
        orderBy: { createdAt: 'asc' },
        include: {
          user: true,
        },
      }),
    };
  }

  async updateMembershipRole(
    requesterId: string,
    requesterGlobalRole: string | null,
    membershipId: string,
    clubRole: ClubMemberRole,
  ) {
    const membership = await this.prisma.membership.findUnique({
      where: { id: membershipId },
      select: {
        id: true,
        userId: true,
        status: true,
        clubRole: true,
        club: {
          select: {
            id: true,
            createdById: true,
          },
        },
      },
    });

    if (!membership) {
      throw new NotFoundException('Membership not found');
    }

    const isOwner = membership.club.createdById === requesterId;
    const isGlobalAdmin = requesterGlobalRole === 'ADMIN';
    const requesterMembership = await this.prisma.membership.findUnique({
      where: {
        userId_clubId: {
          userId: requesterId,
          clubId: membership.club.id,
        },
      },
      select: {
        status: true,
        clubRole: true,
      },
    });

    const canManageAsClubOfficer =
      requesterMembership?.status === MembershipStatus.ACCEPTED &&
      (requesterMembership.clubRole === 'CHAIRPERSON' || requesterMembership.clubRole === 'SECRETARY');

    if (!isOwner && !isGlobalAdmin && !canManageAsClubOfficer) {
      throw new ForbiddenException('Only the club creator, chairperson, secretary, or global admin can promote members');
    }

    if (membership.status !== MembershipStatus.ACCEPTED) {
      throw new BadRequestException('Only accepted members can be assigned ExBo roles');
    }

    if (membership.userId === membership.club.createdById) {
      throw new ConflictException('Use owner privileges for the creator; do not assign creator via membership role');
    }

    return this.prisma.membership.update({
      where: { id: membershipId },
      data: { clubRole },
      select: {
        id: true,
        userId: true,
        clubId: true,
        status: true,
        clubRole: true,
        updatedAt: true,
        user: {
          select: {
            id: true,
            fullName: true,
            email: true,
          },
        },
      },
    });
  }
}
