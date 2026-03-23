import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
} from '@nestjs/common';
import { ClubMemberRole, MembershipStatus } from '@prisma/client';
import { Reflector } from '@nestjs/core';
import { SetMetadata } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';

const REQUIRED_MEMBER_ROLES_KEY = 'requiredMemberRoles';

export const RequiresMemberRole = (...roles: ClubMemberRole[]) =>
  SetMetadata(REQUIRED_MEMBER_ROLES_KEY, roles);

@Injectable()
export class MemberRoleGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly prisma: PrismaService,
  ) {}

  async canActivate(context: ExecutionContext) {
    const requiredRoles = this.reflector.getAllAndOverride<ClubMemberRole[]>(
      REQUIRED_MEMBER_ROLES_KEY,
      [context.getHandler(), context.getClass()],
    );

    if (!requiredRoles || requiredRoles.length === 0) {
      return true;
    }

    const request = context.switchToHttp().getRequest<{
      user?: { id: string; role?: string };
      params?: Record<string, string>;
      originalUrl?: string;
      route?: { path?: string };
    }>();

    const user = request.user;
    if (!user?.id) {
      throw new ForbiddenException('Access denied');
    }

    if (user.role === 'ADMIN') {
      return true;
    }

    const clubId = await this.resolveClubId(request);
    if (!clubId) {
      throw new ForbiddenException('Access denied');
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

    const hasRole =
      membership?.status === MembershipStatus.ACCEPTED &&
      requiredRoles.includes(membership.clubRole);

    if (!hasRole) {
      throw new ForbiddenException('Access denied');
    }

    return true;
  }

  private async resolveClubId(request: {
    params?: Record<string, string>;
    originalUrl?: string;
    route?: { path?: string };
  }) {
    const params = request.params ?? {};

    if (params.clubId) {
      return params.clubId;
    }

    if (!params.id) {
      return null;
    }

    const routeContext = `${request.originalUrl ?? ''} ${request.route?.path ?? ''}`.toLowerCase();

    if (routeContext.includes('/clubs/')) {
      return params.id;
    }

    const event = await this.prisma.event.findUnique({
      where: { id: params.id },
      select: { clubId: true },
    });

    return event?.clubId ?? null;
  }
}
