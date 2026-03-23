import { IsIn } from 'class-validator';
import { MembershipStatus } from '@prisma/client';

export class UpdateMembershipStatusDto {
  @IsIn([MembershipStatus.ACCEPTED, MembershipStatus.REJECTED], {
    message: 'status must be ACCEPTED or REJECTED',
  })
  status!: string;
}
