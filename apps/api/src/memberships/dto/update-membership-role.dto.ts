import { ClubMemberRole } from '@prisma/client';
import { IsEnum } from 'class-validator';

export class UpdateMembershipRoleDto {
  @IsEnum(ClubMemberRole)
  clubRole!: ClubMemberRole;
}
