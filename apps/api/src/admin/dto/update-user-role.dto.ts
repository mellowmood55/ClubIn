import { UserRole } from '@prisma/client';
import { IsIn } from 'class-validator';

export class UpdateUserRoleDto {
  @IsIn([UserRole.STUDENT, UserRole.PATRON])
  role!: UserRole;
}
