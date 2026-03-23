import { IsUUID } from 'class-validator';

export class AttendDto {
  @IsUUID()
  userId!: string;
}
